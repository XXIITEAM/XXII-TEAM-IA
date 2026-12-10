#include "RueVivanteSystem.h"
#include "Animation/AnimationAsset.h"
#include "Camera/CameraActor.h"
#include "Components/SkeletalMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/Engine.h"
#include "Animation/SkeletalMeshActor.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "NavigationSystem.h"
#include "NavigationPath.h"
#include "UnrealClient.h"
#include "CollisionQueryParams.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/Pawn.h"
#include "Components/SceneComponent.h"
#include "HAL/FileManager.h"
#include "Kismet/GameplayStatics.h"
#include "Misc/FileHelper.h"
#include "Misc/Guid.h"
#include "Misc/PackageName.h"
#include "Misc/Paths.h"
#include "Misc/Parse.h"
#include "Misc/CommandLine.h"
#include "Policies/CondensedJsonPrintPolicy.h"
#include "Serialization/JsonSerializer.h"

DEFINE_LOG_CATEGORY_STATIC(LogRueVivante, Log, All);

bool URueVivanteSystem::DoesSupportWorldType(EWorldType::Type Type) const {
    return Type == EWorldType::PIE || Type == EWorldType::Game;
}

TStatId URueVivanteSystem::GetStatId() const {
    RETURN_QUICK_DECLARE_CYCLE_STAT(URueVivanteSystem, STATGROUP_Tickables);
}

void URueVivanteSystem::Deinitialize() {
    if(CurrentCut!=INDEX_NONE) ToggleCut(CurrentCut,false);
    if (bReady) Change(TEXT("session_end"));
    Super::Deinitialize();
}

void URueVivanteSystem::Change(const FString& Kind, const Resident* R, const FString& Detail, const Resident* Other) {
    auto Row = MakeShared<FJsonObject>();
    Row->SetStringField(TEXT("scope"), TEXT("local_gameplay_demo"));
    Row->SetStringField(TEXT("kind"), Kind);
    Row->SetStringField(TEXT("detail"), Detail);
    Row->SetNumberField(TEXT("seconds"), CurrentTime);
    if (R) {
        Row->SetStringField(TEXT("actor"), R->Name);
        if (R->Actor.IsValid()) {
            const FVector V = R->Actor->GetActorLocation();
            Row->SetNumberField(TEXT("x"), V.X);
            Row->SetNumberField(TEXT("y"), V.Y);
        }
    }
    if (Other) Row->SetStringField(TEXT("peer"), Other->Name);
    FString Line;
    auto Writer = TJsonWriterFactory<TCHAR, TCondensedJsonPrintPolicy<TCHAR>>::Create(&Line);
    FJsonSerializer::Serialize(Row, Writer);
    if (!Trace.IsEmpty()) {
        Line += LINE_TERMINATOR;
        FFileHelper::SaveStringToFile(Line, *Trace, FFileHelper::EEncodingOptions::ForceUTF8WithoutBOM,
                                     &IFileManager::Get(), FILEWRITE_Append);
    }
    UE_LOG(LogRueVivante, Display, TEXT("%s | %s | %s"), *Kind, R ? *R->Name : TEXT("-"), *Detail);
}

bool URueVivanteSystem::FindCast() {
    UWorld* W = GetWorld();
    if (!W) return false;
    ASkeletalMeshActor* Cast[2]{nullptr, nullptr};
    for (TActorIterator<ASkeletalMeshActor> It(W); It; ++It) {
        if (It->ActorHasTag(FName(TEXT("CivRueCamille")))) Cast[0] = *It;
        if (It->ActorHasTag(FName(TEXT("CivRueLeonie")))) Cast[1] = *It;
    }
    if (!Cast[0] || !Cast[1] || Cast[0] == Cast[1]) return false;
    for (int32 I=0; I<2; ++I) {
        const auto* Mesh = Cast[I]->GetSkeletalMeshComponent();
        if (!Mesh || !Mesh->GetSkeletalMeshAsset() || !Mesh->AnimationData.AnimToPlay) return false;
    }
    for (TActorIterator<ACameraActor> It(W); It; ++It) {
        if (It->ActorHasTag(FName(TEXT("CivRueCamera")))) { Camera = *It; break; }
    }
    if (!Camera.IsValid()) return false;
    int32 Seed = static_cast<int32>(FPlatformTime::Cycles());
    FParse::Value(FCommandLine::Get(), TEXT("CivRueSeed="), Seed);
    const FString Dir = FPaths::Combine(FPaths::ProjectSavedDir(), TEXT("Logs"));
    IFileManager::Get().MakeDirectory(*Dir, true);
    Trace = FPaths::Combine(Dir, FString::Printf(TEXT("RueVivante_%s.jsonl"), *FGuid::NewGuid().ToString(EGuidFormats::Digits)));
    const float HomeX[2]{-525.f,490.f}, BoxX[2]{-480.f,445.f};
    for (int32 I=0; I<2; ++I) {
        auto& R=Pair[I];
        R.Index=I;
        R.Name=I==0 ? TEXT("Camille"):TEXT("Léonie");
        R.Actor=Cast[I];
        R.Walk=Cast[I]->GetSkeletalMeshComponent()->AnimationData.AnimToPlay;
        R.Mind.Initialize(Seed ^ (I==0 ? 6137 : 41789));
        R.Lane=I==0 ? 117.f : 169.f;
        const double Z=Cast[I]->GetActorLocation().Z;
        R.Home=FVector(HomeX[I], 196, Z);
        R.Box=FVector(BoxX[I], 210, Z);
        R.Speed=R.Mind.FRandRange(107.f,134.f);
        R.NextChoice=CurrentTime+R.Mind.FRandRange(.25f,.9f);
        R.NextOffer=CurrentTime+R.Mind.FRandRange(.2f,1.8f);
        Cast[I]->SetActorLocation(FVector(HomeX[I], R.Lane, Z),false);
    }
    Change(TEXT("session_start"), nullptr, FString::Printf(TEXT("map=RueVivante seed=%d; local rules, no external activity"),Seed));
    FindHouses();
    return true;
}

void URueVivanteSystem::Face(Resident& R, const FVector& Target) {
    if (!R.Actor.IsValid()) return;
    const FVector D=Target-R.Actor->GetActorLocation();
    if (D.SizeSquared2D()>1.) R.Actor->SetActorRotation(FRotator(0,D.Rotation().Yaw-90.0,0));
}

void URueVivanteSystem::SetMoving(Resident& R, bool bMove) {
    if (!R.Actor.IsValid() || R.bWalking == bMove) return;
    R.bWalking=bMove;
    auto* C = R.Actor->GetSkeletalMeshComponent();
    if (!C || !R.Walk.IsValid()) return;
    C->PlayAnimation(R.Walk.Get(), true);
    if (!bMove) C->SetPosition(0.0f, false);
    C->bPauseAnims=!bMove;
}

bool URueVivanteSystem::PlanNav(Resident& R, const FVector& Target) {
    auto* W=GetWorld();
    if(!W || !R.Actor.IsValid()) return false;
    auto* N=FNavigationSystem::GetCurrent<UNavigationSystemV1>(W);
    if(!N) return false;
    const auto P=R.Actor->GetActorLocation();
    const auto Feet=P-FVector(0,0,R.NavFootOffset);
    const auto Goal=Target-FVector(0,0,R.NavFootOffset);
    const FVector Ext(32,32,115);
    FNavLocation Start, End;
    if(!N->ProjectPointToNavigation(Feet,Start,Ext) || !N->ProjectPointToNavigation(Goal,End,Ext)) return false;
    if(!R.bFootOffsetReady) {
        R.NavFootOffset=P.Z-Start.Location.Z;
        R.bFootOffsetReady=true;
    }
    const auto* Found=UNavigationSystemV1::FindPathToLocationSynchronously(W, Start.Location, End.Location);
    if(!Found || !Found->IsValid() || Found->IsPartial() || Found->PathPoints.IsEmpty()) return false;
    TArray<FVector> Planned;
    for(const FVector& V : Found->PathPoints) {
        const FVector Point=V+FVector(0,0,R.NavFootOffset);
        if(Planned.IsEmpty() && FVector::DistSquared(P,Point)<25.) continue;
        Planned.Add(Point);
    }
    if(Planned.IsEmpty()) return false;
    R.Path=MoveTemp(Planned);
    Change(TEXT("nav_path"),&R,FString::Printf(TEXT("%s; Recast points=%d goal=(%.1f,%.1f)"),*R.Goal,R.Path.Num(),End.Location.X,End.Location.Y));
    return true;
}

bool URueVivanteSystem::TryMoveNav(Resident& R, const FVector& Position) {
    if(!R.Actor.IsValid()) return false;
    const auto P=R.Actor->GetActorLocation();
    const FVector CapsuleLift(0,0,85.-R.NavFootOffset);
    FCollisionObjectQueryParams Objects;
    Objects.AddObjectTypesToQuery(ECC_WorldStatic);
    Objects.AddObjectTypesToQuery(ECC_WorldDynamic);
    FCollisionQueryParams Query(SCENE_QUERY_STAT(CivRueNavMove),false);
    for(const auto& Other:Pair) if(Other.Actor.IsValid()) Query.AddIgnoredActor(Other.Actor.Get());
    FHitResult Hit;
    if(GetWorld()->SweepSingleByObjectType(Hit,P+CapsuleLift,Position+CapsuleLift,FQuat::Identity,Objects,FCollisionShape::MakeCapsule(18.,74.),Query)) {
        Change(TEXT("nav_collision_stop"),&R,GetNameSafe(Hit.GetActor()));
        return false;
    }
    R.Actor->SetActorLocation(Position,false);
    return true;
}

void URueVivanteSystem::AbortNav(Resident& R) {
    const auto Old=R.Access;
    const double Y=R.Actor->GetActorLocation().Y;
    auto& H=Houses[R.Index];
    R.Path.Reset();
    SetMoving(R,false);
    const bool bIn=(Old==Phase::IndoorMove || Old==Phase::Indoors || Old==Phase::ApproachOut || Old==Phase::WaitDoorOut
        || ((Old==Phase::Entering || Old==Phase::Leaving) && Y>H.DoorCenter.Y));
    R.Access=bIn?Phase::Indoors:Phase::Outdoors;
    CloseDoor(H);
    R.NextChoice=CurrentTime+1.4;
}

void URueVivanteSystem::Think(Resident& R) {
    if (!R.Actor.IsValid()) return;
    const FVector P=R.Actor->GetActorLocation();
    auto& H=Houses[R.Index];
    if(R.Access==Phase::Indoors) {
        if(CurrentTime < R.NextChoice || !H.Ready()) return;
        const int32 Pick=R.IndoorChoices==0 ? R.Mind.RandRange(0,2) : R.Mind.RandRange(0,4);
        ++R.IndoorChoices;
        if(Pick>=3) {
            R.Goal=TEXT("sortie_maison");
            R.Access=Phase::ApproachOut;
            if(!PlanNav(R,FVector(H.DoorCenter.X,H.DoorCenter.Y+58.0,P.Z))) { AbortNav(R); return; }
            Change(TEXT("exit_chosen"), &R, TEXT("decides to go outside"));
        } else if(Pick==0) {
            R.NextChoice=CurrentTime+R.Mind.FRandRange(1.7f,3.8f);
            Change(TEXT("indoor_activity_chosen"),&R,TEXT("reste dans le salon"));
            if(GEngine) GEngine->AddOnScreenDebugMessage(420+R.Index,1.8f,FColor::Cyan,R.Name+TEXT(" se repose au salon."));
        } else {
            R.Goal=Pick==1?TEXT("coin_salon"):TEXT("coin_repas");
            const double TargetX=H.DoorCenter.X+(Pick==1?-45.:45.);
            const double TargetY=Pick==1?526.:550.;
            if(!PlanNav(R,FVector(TargetX,TargetY,P.Z))) { AbortNav(R); return; }
            R.Access=Phase::IndoorMove;
            Change(TEXT("indoor_activity_chosen"),&R,R.Goal);
            if(GEngine) GEngine->AddOnScreenDebugMessage(420+R.Index,1.8f,FColor::Cyan,R.Name+(Pick==1?TEXT(" rejoint le salon."):TEXT(" fait un tour vers la table.")));
        }
        return;
    }
    if(R.Access!=Phase::Outdoors) return;
    const float Choice=R.Mind.FRand();
    FVector Target;
    if (Choice<.28f && FVector::DistSquared2D(P,R.Box)>900.0) {
        R.Goal=TEXT("boite_aux_lettres");
        Target=R.Box;
    } else if (Choice<.54f && FVector::DistSquared2D(P,R.Home)>900.0) {
        R.Goal=TEXT("retour_maison");
        Target=R.Home;
        if(H.Ready()) R.Access=Phase::ApproachIn;
    } else {
        R.Goal=TEXT("promenade");
        bool bSelected=false;
        for(int32 Attempt=0; Attempt<8; ++Attempt) {
            const float Angle=R.Mind.FRandRange(0.f,2.f*PI), Radius=R.Mind.FRandRange(230.f,780.f);
            Target=P+FVector(FMath::Cos(Angle)*Radius,FMath::Sin(Angle)*Radius,0.);
            // Eligibility for the outdoor activity, not intermediate route nodes.
            if(Target.Y>290. || !PlanNav(R,Target)) continue;
            bSelected=true;
            break;
        }
        if(!bSelected) { Change(TEXT("nav_destination_unavailable"),&R,R.Goal); AbortNav(R); return; }
    }
    if(R.Goal!=TEXT("promenade") && !PlanNav(R,Target)) {
        Change(TEXT("nav_destination_unavailable"),&R,R.Goal);
        AbortNav(R);
        return;
    }
    Change(TEXT("destination_chosen"), &R, R.Goal+FString::Printf(TEXT(" (%.0f, %.0f)"),Target.X,Target.Y));
}

void URueVivanteSystem::Step(Resident& R, float Dt) {
    if (!R.Actor.IsValid() || CurrentTime < R.HoldUntil) { SetMoving(R,false); return; }
    TickAccess(R);
    if (R.Path.IsEmpty() && CurrentTime>=R.NextChoice) Think(R);
    if (R.Path.IsEmpty()) { SetMoving(R,false); return; }
    const FVector P=R.Actor->GetActorLocation(), Target=R.Path[0];
    const FVector D=Target-P;
    const double Range=D.Size(), Budget=R.Speed*Dt;
    if (Range<=Budget || Range<1.) {
        if(!TryMoveNav(R,Target)) { AbortNav(R); return; }
        R.Path.RemoveAt(0);
        if(R.Path.IsEmpty()) OnPathEnd(R);
    } else {
        Face(R,Target);
        SetMoving(R,true);
        if(!TryMoveNav(R,P+D*(Budget/Range))) { AbortNav(R); return; }
    }
}

void URueVivanteSystem::Social() {
    auto& A=Pair[0]; auto& B=Pair[1];
    if(!A.Actor.IsValid() || !B.Actor.IsValid()) return;
    const bool bOut=(A.Access==Phase::Outdoors && B.Access==Phase::Outdoors);
    const bool bClose=bOut && FVector::DistSquared2D(A.Actor->GetActorLocation(),B.Actor->GetActorLocation())<195.*195.;
    if(OfferedBy!=INDEX_NONE) {
        if(CurrentTime<AnswerAt) return;
        auto& From=Pair[OfferedBy]; auto& To=Pair[1-OfferedBy];
        if(bClose && To.Mind.FRand()<.58f) {
            // The recipient consumes their own independent random state. No relationship is persisted.
            Face(From,To.Actor->GetActorLocation());
            Face(To,From.Actor->GetActorLocation());
            From.HoldUntil=To.HoldUntil=CurrentTime+1.65;
            Change(TEXT("reply"), &To, TEXT("Bonjour !"), &From);
            if(GEngine) GEngine->AddOnScreenDebugMessage(412, 2.0f, FColor::Green, To.Name+TEXT(" : Bonjour !"));
        } else {
            Change(TEXT("no_reply"), &To, bClose?TEXT("chooses to continue"):TEXT("has moved out of range"), &From);
        }
        From.NextOffer=CurrentTime+From.Mind.FRandRange(5.f,9.f);
        To.NextOffer=CurrentTime+To.Mind.FRandRange(4.f,8.f);
        OfferedBy=INDEX_NONE;
        return;
    }
    if(!bClose) return;
    for (int32 I=0; I<2; ++I) {
        auto& From=Pair[I]; auto& To=Pair[1-I];
        if(CurrentTime<From.NextOffer || CurrentTime<From.HoldUntil) continue;
        From.NextOffer=CurrentTime+From.Mind.FRandRange(1.25f,2.6f);
        if(From.Mind.FRand()>.48f) continue;
        OfferedBy=I;
        AnswerAt=CurrentTime+To.Mind.FRandRange(.35f,.7f);
        From.HoldUntil=AnswerAt;
        Face(From,To.Actor->GetActorLocation());
        Change(TEXT("offer"), &From, TEXT("Salut !"), &To);
        if(GEngine) GEngine->AddOnScreenDebugMessage(411, 1.65f, FColor::Yellow, From.Name+TEXT(" : Salut !"));
        break;
    }
}

void URueVivanteSystem::Tick(float Dt) {
    UWorld* W = GetWorld();
    if(!W) return;
    if(!bInspectedMap) {
        FString Name=FPackageName::GetShortName(W->GetOutermost());
        bMap=Name==TEXT("RueVivante") || (Name.StartsWith(TEXT("UEDPIE_")) && Name.EndsWith(TEXT("_RueVivante")));
        bInspectedMap=true;
    }
    if(!bMap || W->GetNetMode()==NM_Client || W->GetNetMode()==NM_DedicatedServer) return;
    CurrentTime+=Dt;
    if(!bReady) {
        if(CurrentTime<NextInitTry) return;
        NextInitTry=CurrentTime+.5;
        bReady=FindCast();
        return;
    }
    if(!bViewReady && CurrentTime>.6) {
        if(APlayerController* PC=UGameplayStatics::GetPlayerController(W,0)) {
            PC->SetViewTarget(Camera.Get());
            if(APawn* Pawn=PC->GetPawn()) {
                Pawn->SetActorHiddenInGame(true);
                Pawn->SetActorEnableCollision(false);
                Pawn->SetActorTickEnabled(false);
            }
            PC->SetIgnoreMoveInput(true);
            PC->SetIgnoreLookInput(true);
            bViewReady=true;
            if(GEngine) GEngine->AddOnScreenDebugMessage(410,4.f,FColor::Cyan,TEXT("Rue vivante — décisions locales, démonstration"));
        }
    }
    if(FParse::Param(FCommandLine::Get(),TEXT("CivRueVisualQA"))) {
        const double Times[3]{.66,3.8,7.3};
        if(QAFrame<3 && CurrentTime>=Times[QAFrame]) {
            ++QAFrame;
            const FString Dir=FPaths::Combine(FPaths::ProjectSavedDir(),TEXT("Logs"));
            FScreenshotRequest::RequestScreenshot(
                FPaths::Combine(Dir,FString::Printf(TEXT("RueNav-QA-%d.png"),QAFrame)),false,false,true);
        }
    }
    const float StepTime=FMath::Min(Dt,.1f);
    TickHouses(StepTime);
    Social();
    for(auto& R:Pair) Step(R,StepTime);
}


void URueVivanteSystem::FindHouses() {
    UWorld* W=GetWorld();
    if(!W) return;
    for(TActorIterator<AActor> It(W); It; ++It) {
        auto* A=*It;
        const int32 I=A->ActorHasTag(FName(TEXT("CIV_HOME_CAMILLE"))) ? 0
            : A->ActorHasTag(FName(TEXT("CIV_HOME_LEONIE"))) ? 1 : INDEX_NONE;
        if(I==INDEX_NONE) continue;
        auto& H=Houses[I];
        const bool bDoor=A->ActorHasTag(FName(TEXT("CIV_HOME_DOOR")));
        const bool bHandle=A->ActorHasTag(FName(TEXT("CIV_HOME_HANDLE")));
        if(bDoor || bHandle) {
            if(auto* Root=A->GetRootComponent()) Root->SetMobility(EComponentMobility::Movable);
            H.DoorPieces.Add({A,A->GetActorTransform()});
            if(bDoor) {
                H.DoorCenter=A->GetActorLocation();
                H.Hinge=H.DoorCenter + FVector(-46.,0.,0.);
            }
        }
        if(A->ActorHasTag(FName(TEXT("CIV_HOME_CUT")))) H.CutPieces.Add({A,A->IsHidden()});
    }
    for(int32 I=0; I<2; ++I) {
        auto& H=Houses[I];
        auto& R=Pair[I];
        if(H.Ready() && H.DoorCenter.Y>260. && H.DoorCenter.Y<450.) {
            const double Z=R.Actor->GetActorLocation().Z;
            R.Home=FVector(H.DoorCenter.X,H.DoorCenter.Y-62.,Z);
            R.Box=FVector(H.DoorCenter.X+33.,178.,Z);
            Change(TEXT("home_ready"),&R,FString::Printf(TEXT("door=(%.0f,%.0f) pieces=%d cutaway=%d"),H.DoorCenter.X,H.DoorCenter.Y,H.DoorPieces.Num(),H.CutPieces.Num()));
        } else {
            H.DoorPieces.Reset();
            Change(TEXT("home_unavailable"),&R,TEXT("no valid tagged doorway; exterior routines remain"));
        }
    }
}

void URueVivanteSystem::ToggleCut(int32 Index, bool bActive) {
    auto& H=Houses[Index];
    for(auto& Item:H.CutPieces) if(Item.Actor.IsValid()) {
        Item.Actor->SetActorHiddenInGame(bActive || Item.bOriginallyHidden);
    }
    Change(bActive?TEXT("cutaway_on"):TEXT("cutaway_off"),&Pair[Index],
        TEXT("visual only; no resident hidden, no collision changes"));
}

void URueVivanteSystem::TickHouses(float Dt) {
    for(int32 I=0;I<2;++I) {
        auto& H=Houses[I];
        const float Old=H.Openness;
        H.Openness=FMath::FInterpConstantTo(Old,H.bWantOpen?1.f:0.f,Dt,2.85f);
        if(Old!=H.Openness) {
            const float Yaw=87.f*H.Openness;
            const FQuat Q(FVector::UpVector,FMath::DegreesToRadians(Yaw));
            for(auto& P:H.DoorPieces) if(P.Actor.IsValid()) {
                const FVector V=H.Hinge + Q.RotateVector(P.Closed.GetLocation()-H.Hinge);
                P.Actor->SetActorLocationAndRotation(V,Q*P.Closed.GetRotation(),false,nullptr,ETeleportType::TeleportPhysics);
            }
            if(H.Openness>=1.f) Change(TEXT("door_open"),&Pair[I],TEXT("hinged door fully open"));
            if(H.Openness<=0.f) Change(TEXT("door_closed"),&Pair[I],TEXT("hinged door fully closed"));
        }
    }
    if(CurrentCut!=INDEX_NONE && CurrentTime>=Houses[CurrentCut].CutUntil) {
        ToggleCut(CurrentCut,false);
        CurrentCut=INDEX_NONE;
    }
    if(CurrentCut!=INDEX_NONE) return;
    for(int32 I=0;I<2;++I) {
        auto& H=Houses[I];
        if(H.CutAfter>=0 && CurrentTime>=H.CutAfter && !H.CutPieces.IsEmpty() && (Pair[I].Access==Phase::Indoors || Pair[I].Access==Phase::IndoorMove)) {
            H.CutAfter=-1;
            H.CutUntil=CurrentTime+3.0;
            CurrentCut=I;
            ToggleCut(I,true);
            break;
        }
    }
}

void URueVivanteSystem::CloseDoor(House& H) {
    H.bWantOpen=false;
}

void URueVivanteSystem::TickAccess(Resident& R) {
    if(R.Access!=Phase::WaitDoorIn && R.Access!=Phase::WaitDoorOut) return;
    auto& H=Houses[R.Index];
    if(H.Openness<.99f || CurrentTime<R.NextPathTry) return;
    R.NextPathTry=CurrentTime+.16;
    const double Z=R.Actor->GetActorLocation().Z;
    const double X=H.DoorCenter.X;
    const bool bIn=R.Access==Phase::WaitDoorIn;
    R.Goal=bIn?TEXT("entree_maison"):TEXT("sortie_maison");
    if(!PlanNav(R,FVector(X,bIn?505.:R.Lane,Z))) {
        if(CurrentTime>=R.DoorWaitDeadline) {
            Change(TEXT("nav_door_unavailable"),&R,R.Goal);
            AbortNav(R);
        }
        return;
    }
    R.Access=bIn?Phase::Entering:Phase::Leaving;
    Change(bIn?TEXT("entry_started"):TEXT("exit_started"),&R,TEXT("Recast found a route through open door"));

}

void URueVivanteSystem::OnPathEnd(Resident& R) {
    auto& H=Houses[R.Index];
    SetMoving(R,false);
    switch(R.Access) {
        case Phase::ApproachIn:
            R.Access=Phase::WaitDoorIn;
            H.bWantOpen=true;
            R.DoorWaitDeadline=CurrentTime+4.0;
            Change(TEXT("door_requested"),&R,TEXT("entry; outside threshold"));
            return;
        case Phase::Entering:
            R.Access=Phase::Indoors;
            R.IndoorChoices=0;
            R.NextChoice=CurrentTime+R.Mind.FRandRange(1.7f,2.7f);
            H.CutAfter=CurrentTime+1.25;
            CloseDoor(H);
            Change(TEXT("inside_home"),&R,TEXT("resident arrived in living room"));
            return;
        case Phase::IndoorMove:
            R.Access=Phase::Indoors;
            R.NextChoice=CurrentTime+R.Mind.FRandRange(1.5f,3.8f);
            Change(TEXT("indoor_activity_arrived"),&R,R.Goal);
            return;
        case Phase::ApproachOut:
            R.Access=Phase::WaitDoorOut;
            H.bWantOpen=true;
            R.DoorWaitDeadline=CurrentTime+4.0;
            Change(TEXT("door_requested"),&R,TEXT("exit; inside threshold"));
            return;
        case Phase::Leaving:
            R.Access=Phase::Outdoors;
            CloseDoor(H);
            R.NextChoice=CurrentTime+R.Mind.FRandRange(.6f,2.0f);
            Change(TEXT("outside_again"),&R,TEXT("resident returned to the sidewalk"));
            return;
        default: break;
    }
    R.NextChoice=CurrentTime+R.Mind.FRandRange(1.0f,2.9f);
    Change(TEXT("arrived"),&R,R.Goal);
    if(R.Goal==TEXT("boite_aux_lettres")) Change(TEXT("local_mailbox_checked"),&R,TEXT("prop checked; no connected mailbox"));
}
