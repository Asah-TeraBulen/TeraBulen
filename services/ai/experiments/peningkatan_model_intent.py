"""
Peningkatan model klasifikasi intent - Chatbot Grosir Tera Bulen (Tim A26-CS075)

Teknik yang diuji:
  1. Penyetelan hyperparameter (GridSearchCV) pada TF-IDF dan Logistic Regression / Naive Bayes.
  2. Augmentasi data teks (random deletion, random swap, synonym replacement).

Prinsip evaluasi (agar hasil tidak bias):
  - Penyetelan dan pemilihan teknik HANYA memakai data training (validasi silang).
  - Augmentasi hanya diterapkan pada data latih di tiap fold; data validasi tetap asli.
  - Estimasi performa konfigurasi hasil tuning memakai nested cross-validation.
  - Data uji resmi (intent_test.csv) hanya dipakai sekali di akhir, jika tersedia.

Cara menjalankan (dari folder services/ai):
    python experiments/peningkatan_model_intent.py
    python experiments/peningkatan_model_intent.py --test path/ke/intent_test.csv
"""
import argparse
import random
import sys
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score
from sklearn.model_selection import (
    GridSearchCV,
    RepeatedStratifiedKFold,
    StratifiedKFold,
)
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline

warnings.filterwarnings("ignore")

BASE_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE_DIR))
import preprocessing as P  # noqa: E402

OUTPUT_DIR = Path(__file__).resolve().parent / "hasil"
OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
SEED = 42

# ==================================================
# 1. AUGMENTASI DATA
# ==================================================
# Semua augmentasi bekerja pada teks yang SUDAH dinormalisasi, karena
# normalisasi sudah menyeragamkan slang (gak -> tidak, dst.), sehingga
# augmentasi slang tidak akan menghasilkan data baru.

SINONIM = {
    "pesan": ["order", "beli"],
    "order": ["pesan"],
    "beli": ["ambil", "pesan"],
    "ambil": ["beli"],
    "kirim": ["antar"],
    "antar": ["kirim"],
    "diantar": ["dikirim"],
    "dikirim": ["diantar"],
    "harga": ["tarif"],
    "tersedia": ["ada"],
    "ada": ["tersedia"],
    "rusak": ["cacat"],
    "cacat": ["rusak"],
    "lambat": ["lama"],
    "lama": ["lambat"],
    "masalah": ["kendala"],
    "kendala": ["masalah"],
    "tolong": ["mohon"],
    "mohon": ["tolong"],
    "bantu": ["bantuin"],
    "terima": ["makasih"],
    "kasih": ["makasih"],
    "jual": ["sedia"],
    "toko": ["warung"],
    "buka": ["operasional"],
}


def random_deletion(kata, rng, p=0.12):
    if len(kata) <= 3:
        return kata
    sisa = [k for k in kata if rng.random() > p]
    return sisa if len(sisa) >= 3 else kata


def random_swap(kata, rng, n=1):
    kata = kata[:]
    if len(kata) < 2:
        return kata
    for _ in range(n):
        i, j = rng.sample(range(len(kata)), 2)
        kata[i], kata[j] = kata[j], kata[i]
    return kata


def synonym_replacement(kata, rng, n=2):
    kata = kata[:]
    kandidat = [i for i, k in enumerate(kata) if k in SINONIM]
    rng.shuffle(kandidat)
    for i in kandidat[:n]:
        kata[i] = rng.choice(SINONIM[kata[i]])
    return kata


METODE = {
    "random_deletion": random_deletion,
    "random_swap": random_swap,
    "synonym_replacement": synonym_replacement,
}


def augmentasi(texts, labels, metode, kali, seed):
    """Tambahkan `kali` salinan per data; hasil duplikat dengan data asli dibuang."""
    if not metode or kali <= 0:
        return list(texts), list(labels)
    rng = random.Random(seed)
    ada = set(texts)
    out_x, out_y = list(texts), list(labels)
    for t, y in zip(texts, labels):
        kata = t.split()
        for _ in range(kali):
            baru = " ".join(METODE[rng.choice(metode)](kata, rng))
            if baru and baru not in ada:
                ada.add(baru)
                out_x.append(baru)
                out_y.append(y)
    return out_x, out_y


# ==================================================
# 2. UTILITAS EVALUASI
# ==================================================

def buat_pipeline(model="lr", **kw):
    tfidf = TfidfVectorizer(
        ngram_range=kw.get("ngram_range", (1, 2)),
        analyzer=kw.get("analyzer", "word"),
        sublinear_tf=kw.get("sublinear_tf", False),
        min_df=kw.get("min_df", 1),
    )
    if model == "lr":
        clf = LogisticRegression(
            C=kw.get("C", 1.0),
            class_weight=kw.get("class_weight"),
            max_iter=2000,
        )
    else:
        clf = MultinomialNB(alpha=kw.get("alpha", 1.0))
    return Pipeline([("tfidf", tfidf), ("clf", clf)])


def metrik(y, p):
    return {
        "accuracy": accuracy_score(y, p),
        "precision_macro": precision_score(y, p, average="macro", zero_division=0),
        "recall_macro": recall_score(y, p, average="macro", zero_division=0),
        "f1_macro": f1_score(y, p, average="macro", zero_division=0),
    }


def cv_skor(X, y, buat_model, metode=None, kali=0, n_splits=5, n_repeats=5):
    """CV berulang; augmentasi hanya pada data latih tiap fold."""
    rskf = RepeatedStratifiedKFold(n_splits=n_splits, n_repeats=n_repeats, random_state=SEED)
    baris = []
    for k, (tr, va) in enumerate(rskf.split(X, y)):
        xtr, ytr = augmentasi(X[tr], y[tr], metode, kali, SEED + k)
        m = buat_model()
        m.fit(xtr, ytr)
        baris.append(metrik(y[va], m.predict(X[va])))
    return pd.DataFrame(baris)


def ringkas(df):
    return {f"{c}_mean": df[c].mean() for c in df} | {f"{c}_std": df[c].std() for c in df}


# ==================================================
# 3. DATA
# ==================================================

def cari_test(arg):
    kandidat = [Path(arg)] if arg else []
    kandidat += [
        BASE_DIR / "intent_test.csv",
        BASE_DIR / "data" / "intent_test.csv",
        BASE_DIR.parent.parent.parent / "data" / "intent_test.csv",
        BASE_DIR.parent.parent / "data" / "intent_test.csv",
    ]
    return next((p for p in kandidat if p.exists()), None)


def muat(path):
    d = pd.read_csv(path).dropna(subset=["text", "intent"])
    d["text"] = d["text"].astype(str).str.strip().map(P.normalisasi_teks)
    d["intent"] = d["intent"].astype(str).str.strip()
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--test", default=None, help="Path intent_test.csv (opsional)")
    args = ap.parse_args()

    train = muat(BASE_DIR / "intent_train.csv")
    X, y = train["text"].to_numpy(), train["intent"].to_numpy()
    print(f"Data training: {len(X)} | kelas: {dict(pd.Series(y).value_counts())}")

    # ---------------------------------------------- 3.1 baseline
    print("\n[1] Baseline (konfigurasi awal)")
    base_lr = cv_skor(X, y, lambda: buat_pipeline("lr"))
    base_nb = cv_skor(X, y, lambda: buat_pipeline("nb"))
    print(f"  LR  F1 macro: {base_lr.f1_macro.mean():.4f} ± {base_lr.f1_macro.std():.4f}")
    print(f"  NB  F1 macro: {base_nb.f1_macro.mean():.4f} ± {base_nb.f1_macro.std():.4f}")

    # ---------------------------------------------- 3.2 hyperparameter
    print("\n[2] Penyetelan hyperparameter (GridSearchCV, scoring=f1_macro)")
    pipe = Pipeline([("tfidf", TfidfVectorizer()), ("clf", LogisticRegression(max_iter=2000))])
    grid_lr = [
        {
            "tfidf__analyzer": ["word"],
            "tfidf__ngram_range": [(1, 1), (1, 2), (1, 3)],
            "tfidf__sublinear_tf": [False, True],
            "tfidf__min_df": [1, 2],
            "clf__C": [0.1, 1, 3, 10, 30, 100],
        },
        {
            "tfidf__analyzer": ["char_wb"],
            "tfidf__ngram_range": [(2, 4), (2, 5), (3, 5)],
            "tfidf__sublinear_tf": [False, True],
            "tfidf__min_df": [1],
            "clf__C": [0.1, 1, 3, 10, 30, 100],
        },
    ]
    cv_in = RepeatedStratifiedKFold(n_splits=5, n_repeats=3, random_state=SEED)
    gs = GridSearchCV(pipe, grid_lr, scoring="f1_macro", cv=cv_in, n_jobs=-1)
    gs.fit(X, y)
    hasil_gs = pd.DataFrame(gs.cv_results_)
    kolom = [c for c in hasil_gs.columns if c.startswith("param_")] + [
        "mean_test_score", "std_test_score", "rank_test_score"
    ]
    hasil_gs[kolom].sort_values("rank_test_score").to_csv(
        OUTPUT_DIR / "hyperparameter_search_lr.csv", index=False
    )
    best = {k.split("__")[1]: v for k, v in gs.best_params_.items()}
    print("  Terbaik LR:", best, f"(CV F1 {gs.best_score_:.4f})")

    pipe_nb = Pipeline([("tfidf", TfidfVectorizer()), ("clf", MultinomialNB())])
    grid_nb = {
        "tfidf__ngram_range": [(1, 1), (1, 2), (1, 3)],
        "tfidf__sublinear_tf": [False, True],
        "clf__alpha": [0.01, 0.03, 0.1, 0.3, 1.0],
    }
    gs_nb = GridSearchCV(pipe_nb, grid_nb, scoring="f1_macro", cv=cv_in, n_jobs=-1).fit(X, y)
    best_nb = {k.split("__")[1]: v for k, v in gs_nb.best_params_.items()}
    print("  Terbaik NB:", best_nb, f"(CV F1 {gs_nb.best_score_:.4f})")

    # Nested CV: estimasi tidak bias untuk prosedur "tuning + pilih terbaik"
    print("\n[2b] Nested CV (estimasi tanpa bias untuk hasil tuning)")
    outer = RepeatedStratifiedKFold(n_splits=5, n_repeats=2, random_state=SEED + 1)
    nested = []
    for tr, va in outer.split(X, y):
        g = GridSearchCV(
            pipe, grid_lr, scoring="f1_macro",
            cv=StratifiedKFold(5, shuffle=True, random_state=SEED), n_jobs=-1,
        ).fit(X[tr], y[tr])
        nested.append(metrik(y[va], g.predict(X[va])))
    nested = pd.DataFrame(nested)
    print(f"  LR tuned (nested) F1 macro: {nested.f1_macro.mean():.4f} ± {nested.f1_macro.std():.4f}")

    # Pembanding baseline pada fold outer yang sama
    base_outer = []
    for tr, va in outer.split(X, y):
        m = buat_pipeline("lr").fit(X[tr], y[tr])
        base_outer.append(metrik(y[va], m.predict(X[va])))
    base_outer = pd.DataFrame(base_outer)
    print(f"  LR baseline (fold sama)  F1 macro: {base_outer.f1_macro.mean():.4f} ± {base_outer.f1_macro.std():.4f}")

    # ---------------------------------------------- 3.3 augmentasi
    print("\n[3] Augmentasi data (konfigurasi LR awal vs LR hasil tuning)")
    skenario = [
        ("Tanpa augmentasi", None, 0),
        ("Random deletion x2", ["random_deletion"], 2),
        ("Random swap x2", ["random_swap"], 2),
        ("Synonym replacement x2", ["synonym_replacement"], 2),
        ("Gabungan (3 teknik) x1", list(METODE), 1),
        ("Gabungan (3 teknik) x3", list(METODE), 3),
    ]
    baris_aug = []
    per_fold = {}
    for nama_cfg, cfg in (("LR awal", {}), ("LR tuning", best)):
        for nama, metode, kali in skenario:
            df = cv_skor(X, y, lambda cfg=cfg: buat_pipeline("lr", **cfg), metode, kali)
            per_fold[(nama_cfg, nama)] = df.f1_macro.to_numpy()
            ref = per_fold[(nama_cfg, "Tanpa augmentasi")]
            selisih = df.f1_macro.to_numpy() - ref
            baris_aug.append({
                "Konfigurasi": nama_cfg, "Skenario": nama,
                "Accuracy": df.accuracy.mean(),
                "Precision Macro": df.precision_macro.mean(),
                "Recall Macro": df.recall_macro.mean(),
                "F1 Macro": df.f1_macro.mean(),
                "F1 Std": df.f1_macro.std(),
                "Selisih F1 vs tanpa aug": selisih.mean(),
                "Fold lebih baik/sama/lebih buruk": f"{(selisih > 1e-9).sum()}/{(abs(selisih) <= 1e-9).sum()}/{(selisih < -1e-9).sum()}",
            })
            print(f"  {nama_cfg:9s} | {nama:26s} F1={df.f1_macro.mean():.4f} ± {df.f1_macro.std():.4f}  Δ={selisih.mean():+.4f}")
    aug = pd.DataFrame(baris_aug)
    aug.to_csv(OUTPUT_DIR / "hasil_augmentasi.csv", index=False)

    # ---------------------------------------------- 3.4 ringkasan CV
    ringkasan = pd.DataFrame([
        {"Model": "LR awal (ngram 1-2, C=1)", **{k: v for k, v in ringkas(base_lr).items() if k.endswith("mean")}},
        {"Model": "NB awal", **{k: v for k, v in ringkas(base_nb).items() if k.endswith("mean")}},
    ])
    ringkasan.to_csv(OUTPUT_DIR / "baseline_cv_train.csv", index=False)
    pd.DataFrame([
        {"Model": "LR awal", **base_outer.mean().to_dict(), "F1 Std": base_outer.f1_macro.std()},
        {"Model": "LR hasil tuning (nested CV)", **nested.mean().to_dict(), "F1 Std": nested.f1_macro.std()},
    ]).to_csv(OUTPUT_DIR / "nested_cv_tuning.csv", index=False)

    # ---------------------------------------------- 3.5 data uji resmi
    path_test = cari_test(args.test)
    if path_test is None:
        print("\n[4] intent_test.csv tidak ditemukan -> evaluasi data uji dilewati.")
        print("    Jalankan ulang dengan: --test path/ke/intent_test.csv")
        return
    test = muat(path_test)
    Xt, yt = test["text"].to_numpy(), test["intent"].to_numpy()
    print(f"\n[4] Evaluasi data uji resmi ({path_test}, {len(Xt)} data)")

    # pilih skenario augmentasi terbaik berdasarkan CV TRAIN (bukan test)
    sub = aug[aug.Konfigurasi == "LR tuning"].sort_values("F1 Macro", ascending=False)
    pilih = sub.iloc[0]["Skenario"]
    metode_pilih, kali_pilih = next((m, k) for n, m, k in skenario if n == pilih)
    print(f"    Skenario augmentasi terpilih (dari CV train): {pilih}")

    final = []
    def uji(nama, model, metode=None, kali=0):
        xa, ya = augmentasi(X, y, metode, kali, SEED)
        model.fit(xa, ya)
        final.append({"Model": nama, **metrik(yt, model.predict(Xt))})

    uji("LR awal", buat_pipeline("lr"))
    uji("LR + augmentasi", buat_pipeline("lr"), metode_pilih, kali_pilih)
    uji("LR + hyperparameter tuning", buat_pipeline("lr", **best))
    uji("LR + tuning + augmentasi", buat_pipeline("lr", **best), metode_pilih, kali_pilih)
    uji("NB awal", buat_pipeline("nb"))
    uji("NB + tuning", buat_pipeline("nb", **best_nb))
    fin = pd.DataFrame(final)
    fin.to_csv(OUTPUT_DIR / "peningkatan_model_intent.csv", index=False)
    print(fin.round(4).to_string(index=False))


if __name__ == "__main__":
    main()