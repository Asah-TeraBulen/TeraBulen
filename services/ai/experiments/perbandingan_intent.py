
from pathlib import Path
import sys

import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import make_pipeline
from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    classification_report,
    confusion_matrix,
)


# ==================================================
# 1. KONFIGURASI
# ==================================================

BASE_DIR = Path(__file__).resolve().parents[1]
PROJECT_DIR = BASE_DIR.parent.parent.parent

sys.path.insert(0, str(BASE_DIR))
import preprocessing as P

TRAIN_PATH = BASE_DIR / "intent_train.csv"
TEST_PATH = PROJECT_DIR / "data" / "intent_test.csv"

OUTPUT_DIR = Path(__file__).resolve().parent / "hasil"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

# ==================================================
# 2. MEMUAT DATASET RESMI
# ==================================================

train_df = pd.read_csv(TRAIN_PATH)
test_df = pd.read_csv(TEST_PATH)

for df in [train_df, test_df]:
    df.dropna(subset=["text", "intent"], inplace=True)
    df["text"] = df["text"].astype(str).str.strip()
    df["intent"] = df["intent"].astype(str).str.strip()

X_train = train_df["text"].map(P.normalisasi_teks)
y_train = train_df["intent"]

X_test = test_df["text"].map(P.normalisasi_teks)
y_test = test_df["intent"]

print("Jumlah data training:", len(X_train))
print("Jumlah data testing:", len(X_test))

print("\nDistribusi intent training:")
print(y_train.value_counts())

print("\nDistribusi intent testing:")
print(y_test.value_counts())


# ==================================================
# 3. MENYIAPKAN DUA MODEL
# ==================================================

models = {
    "TF-IDF + Logistic Regression": make_pipeline(
        TfidfVectorizer(ngram_range=(1, 2)),
        LogisticRegression(max_iter=2000),
    ),

    "TF-IDF + Multinomial Naive Bayes": make_pipeline(
        TfidfVectorizer(ngram_range=(1, 2)),
        MultinomialNB(),
    ),
}


# ==================================================
# 4. MELATIH DAN MENGEVALUASI MODEL
# ==================================================

results = []
reports = []

for model_name, model in models.items():
    print("\n" + "=" * 60)
    print(model_name)
    print("=" * 60)

    model.fit(X_train, y_train)
    y_pred = model.predict(X_test)

    accuracy = accuracy_score(y_test, y_pred)
    precision = precision_score(
        y_test, y_pred, average="macro", zero_division=0
    )
    recall = recall_score(
        y_test, y_pred, average="macro", zero_division=0
    )
    f1 = f1_score(
        y_test, y_pred, average="macro", zero_division=0
    )

    results.append({
        "Model": model_name,
        "Accuracy": accuracy,
        "Precision Macro": precision,
        "Recall Macro": recall,
        "F1-Score Macro": f1,
    })

    print(f"Accuracy        : {accuracy:.4f}")
    print(f"Precision Macro : {precision:.4f}")
    print(f"Recall Macro    : {recall:.4f}")
    print(f"F1-Score Macro  : {f1:.4f}")

    print("\nClassification Report:")
    print(classification_report(
        y_test, y_pred, zero_division=0
    ))

    labels = sorted(y_train.unique())
    cm = confusion_matrix(y_test, y_pred, labels=labels)

    print("Confusion Matrix:")
    print(pd.DataFrame(cm, index=labels, columns=labels))

    report = classification_report(
        y_test,
        y_pred,
        output_dict=True,
        zero_division=0,
    )

    for label, metrics in report.items():
        if isinstance(metrics, dict):
            reports.append({
                "Model": model_name,
                "Intent": label,
                **metrics,
            })


# ==================================================
# 5. MENYIMPAN HASIL
# ==================================================

hasil = pd.DataFrame(results)

hasil.to_csv(
    OUTPUT_DIR / "perbandingan_model_intent.csv",
    index=False,
)

pd.DataFrame(reports).to_csv(
    OUTPUT_DIR / "classification_report.csv",
    index=False,
)

print("\n" + "=" * 60)
print("HASIL PERBANDINGAN MODEL")
print("=" * 60)
print(hasil.to_string(index=False))

print("\nFile hasil tersimpan di:")
print(OUTPUT_DIR)