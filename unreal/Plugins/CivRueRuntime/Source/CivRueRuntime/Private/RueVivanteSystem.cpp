#include "RueVivanteSystem.h"
#include "Animation/AnimationAsset.h"
#include "Camera/CameraActor.h"
#include "Components/SkeletalMeshComponent.h"
#include "Dom/JsonObject.h"
#include "Engine/Engine.h"
#include "Animation/SkeletalMeshActor.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/Pawn.h"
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

void URueVivanteSystem::Think(Resident& R) {
    if (!R.Actor.IsValid()) return;
    const FVector P=R.Actor->GetActorLocation();
    const float Choice=R.Mind.FRand();
    FVector Target;
    if (Choice<.28f && FVector::DistSquared2D(P,R.Box)>900.0) {
        R.Goal=TEXT("boite_aux_lettres");
        Target=R.Box;
    } else if (Choice<.54f && FVector::DistSquared2D(P,R.Home)>900.0) {
        R.Goal=TEXT("retour_maison");
        Target=R.Home;
    } else {
        R.Goal=TEXT("promenade");
        const float Waypoints[6]{-950.f,-670.f,-215.f,235.f,665.f,950.f};
        TArray<float> Far;
        for(float X:Waypoints) if(FMath::Abs(P.X-X)>210.0) Far.Add(X);
        if(Far.IsEmpty()) return;
        Target=FVector(Far[R.Mind.RandRange(0,Far.Num()-1)],R.Lane,P.Z);
    }
    R.Path.Reset();
    if(FMath::Abs(P.Y-R.Lane)>6.) R.Path.Add(FVector(P.X,R.Lane,P.Z));
    if(FMath::Abs(P.X-Target.X)>6.) R.Path.Add(FVector(Target.X,R.Lane,P.Z));
    if(FMath::Abs(Target.Y-R.Lane)>6.) R.Path.Add(Target);
    if(R.Path.IsEmpty()) R.Path.Add(Target);
    Change(TEXT("destination_chosen"), &R, R.Goal+FString::Printf(TEXT(" (%.0f, %.0f)"),Target.X,Target.Y));
}

void URueVivanteSystem::Step(Resident& R, float Dt) {
    if (!R.Actor.IsValid() || CurrentTime < R.HoldUntil) { SetMoving(R,false); return; }
    if (R.Path.IsEmpty() && CurrentTime>=R.NextChoice) Think(R);
    if (R.Path.IsEmpty()) { SetMoving(R,false); return; }
    const FVector P=R.Actor->GetActorLocation(), Target=R.Path[0];
    const FVector D=Target-P;
    const double Range=D.Size2D(), Budget=R.Speed*Dt;
    if (Range<=Budget || Range<1.) {
        R.Actor->SetActorLocation(Target,false);
        R.Path.RemoveAt(0);
        if(R.Path.IsEmpty()) {
            R.NextChoice=CurrentTime+R.Mind.FRandRange(1.0f,2.9f);
            SetMoving(R,false);
            Change(TEXT("arrived"), &R, R.Goal);
            if(R.Goal==TEXT("boite_aux_lettres")) Change(TEXT("local_mailbox_checked"), &R, TEXT("prop checked; no connected mailbox"));
        }
    } else {
        Face(R,Target);
        SetMoving(R,true);
        R.Actor->SetActorLocation(P+D*(Budget/Range),false);
    }
}

void URueVivanteSystem::Social() {
    auto& A=Pair[0]; auto& B=Pair[1];
    if(!A.Actor.IsValid() || !B.Actor.IsValid()) return;
    const bool bClose=FVector::DistSquared2D(A.Actor->GetActorLocation(),B.Actor->GetActorLocation())<195.*195.;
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
            // A spectator view: hide only the demo's default local pawn.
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
    Social();
    for(auto& R:Pair) Step(R,FMath::Min(Dt,.1f));
}
