from fastapi import APIRouter

router = APIRouter()


@router.get("/metrics")
def get_evaluation_formulas():
    return {
        "formulas": {
            "accuracy": "Correct Predictions / Total Predictions",
            "precision": "TP / (TP + FP)",
            "recall": "TP / (TP + FN)",
            "f1": "2 * (Precision * Recall) / (Precision + Recall)",
        }
    }
