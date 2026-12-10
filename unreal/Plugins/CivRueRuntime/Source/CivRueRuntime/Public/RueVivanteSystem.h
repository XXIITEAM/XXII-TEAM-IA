#pragma once
#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"
#include "RueVivanteSystem.generated.h"

class ASkeletalMeshActor;
class UAnimationAsset;
class ACameraActor;
class AActor;
UCLASS()
class CIVRUERUNTIME_API URueVivanteSystem : public UTickableWorldSubsystem {
    GENERATED_BODY()
public:
    bool DoesSupportWorldType(EWorldType::Type Type) const override;
    void Tick(float DeltaSeconds) override;
    TStatId GetStatId() const override;
    void Deinitialize() override;
private:
    enum class Phase : uint8 { Outdoors, ApproachIn, WaitDoorIn, Entering, Indoors, IndoorMove, ApproachOut, WaitDoorOut, Leaving };
    struct DoorPiece {
        TWeakObjectPtr<AActor> Actor;
        FTransform Closed;
    };
    struct CutPiece {
        TWeakObjectPtr<AActor> Actor;
        bool bOriginallyHidden = false;
    };
    struct House {
        TArray<DoorPiece> DoorPieces;
        TArray<CutPiece> CutPieces;
        FVector Hinge=FVector::ZeroVector;
        FVector DoorCenter=FVector::ZeroVector;
        double CutAfter=-1, CutUntil=-1;
        float Openness=0;
        bool bWantOpen=false;
        bool Ready() const { return DoorPieces.Num()>0; }
    };
    struct Resident {
        FString Name;
        TWeakObjectPtr<ASkeletalMeshActor> Actor;
        TWeakObjectPtr<UAnimationAsset> Walk;
        FRandomStream Mind;
        FVector Home = FVector::ZeroVector;
        FVector Box = FVector::ZeroVector;
        Phase Access=Phase::Outdoors;
        int32 Index=INDEX_NONE, IndoorChoices=0;
        TArray<FVector> Path;
        FString Goal;
        double NavFootOffset = 0, DoorWaitDeadline = 0, NextPathTry = 0;
        bool bFootOffsetReady = false;
        double NextChoice = 0, NextOffer = 0, HoldUntil = 0;
        float Lane = 147, Speed = 120;
        bool bWalking = false;
    };
    Resident Pair[2];
    House Houses[2];
    int32 CurrentCut=INDEX_NONE, QAFrame=0;
    TWeakObjectPtr<ACameraActor> Camera;
    FString Trace;
    int32 OfferedBy = INDEX_NONE;
    double AnswerAt = 0;
    double CurrentTime = 0, NextInitTry = 0;
    bool bReady = false, bMap = false, bInspectedMap = false, bViewReady = false;

    bool FindCast();
    bool PlanNav(Resident& R, const FVector& Target);
    bool TryMoveNav(Resident& R, const FVector& Position);
    void AbortNav(Resident& R);
    void Think(Resident& R);
    void Step(Resident& R, float Dt);
    void SetMoving(Resident& R, bool bMove);
    void Face(Resident& R, const FVector& Target);
    void FindHouses();
    void TickHouses(float Dt);
    void OnPathEnd(Resident& R);
    void TickAccess(Resident& R);
    void CloseDoor(House& H);
    void ToggleCut(int32 Index, bool bActive);
    void Change(const FString& Kind, const Resident* R = nullptr, const FString& Detail = FString(), const Resident* Other = nullptr);
    void Social();
};
