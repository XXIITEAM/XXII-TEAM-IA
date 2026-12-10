#pragma once
#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"
#include "RueVivanteSystem.generated.h"

class ASkeletalMeshActor;
class UAnimationAsset;
class ACameraActor;
UCLASS()
class CIVRUERUNTIME_API URueVivanteSystem : public UTickableWorldSubsystem {
    GENERATED_BODY()
public:
    bool DoesSupportWorldType(EWorldType::Type Type) const override;
    void Tick(float DeltaSeconds) override;
    TStatId GetStatId() const override;
    void Deinitialize() override;
private:
    struct Resident {
        FString Name;
        TWeakObjectPtr<ASkeletalMeshActor> Actor;
        TWeakObjectPtr<UAnimationAsset> Walk;
        FRandomStream Mind;
        FVector Home = FVector::ZeroVector;
        FVector Box = FVector::ZeroVector;
        TArray<FVector> Path;
        FString Goal;
        double NextChoice = 0, NextOffer = 0, HoldUntil = 0;
        float Lane = 147, Speed = 120;
        bool bWalking = false;
    };
    Resident Pair[2];
    TWeakObjectPtr<ACameraActor> Camera;
    FString Trace;
    int32 OfferedBy = INDEX_NONE;
    double AnswerAt = 0;
    double CurrentTime = 0, NextInitTry = 0;
    bool bReady = false, bMap = false, bInspectedMap = false, bViewReady = false;

    bool FindCast();
    void Think(Resident& R);
    void Step(Resident& R, float Dt);
    void SetMoving(Resident& R, bool bMove);
    void Face(Resident& R, const FVector& Target);
    void Change(const FString& Kind, const Resident* R = nullptr, const FString& Detail = FString(), const Resident* Other = nullptr);
    void Social();
};
