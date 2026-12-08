# Related research

The published work each benchmark in this repository speaks to. Every paper below was opened in full on 4 December 2026 and each figure was found in the paper itself. The figures are the authors' own, on their own datasets; none of these papers tested our benchmarks, and our results are measurements on one specific setup each.

## ontology-studio: chaining facts, and showing every step

| Paper | What the authors report | How it relates |
| :--- | :--- | :--- |
| Press et al., [Measuring and Narrowing the Compositionality Gap in Language Models](https://aclanthology.org/2023.findings-emnlp.378/), Findings of EMNLP 2023 | Of the two hop questions where a model answers both single hop questions correctly, it still gets the combined question wrong about 40% of the time, and the gap stays roughly constant as models grow (Section 1, Figure 1) | Knowing each fact is not the same as chaining them. In the [studio](../ontology-studio), 142 of 329 explained verdicts chain 3 or more facts |
| Park et al., [DocHop-QA](https://aclanthology.org/2026.emnlp-main.2563/), EMNLP 2026 | The best retriever's top 5 holds a needed snippet for 0.76 of questions, but every snippet a multi hop answer needs for only 0.39 (Section 7, Table 10) | Retrieval tends to miss one link of a chain. The studio reasons over the whole ontology rather than retrieved passages |
| Turpin et al., [Language Models Don't Always Say What They Think](https://arxiv.org/abs/2305.04388), NeurIPS 2023 | Step by step explanations a model writes can hide the real reason for its answer; a bias the explanations never mention drops accuracy by up to 36.3% on 13 tasks (Section 3.2) | The studio's steps are the facts and rules the reasoner actually used, each marked as written or derived |
| Luo et al., [Reasoning on Graphs](https://arxiv.org/abs/2310.01061), ICLR 2024 | Planning relation paths grounded in a knowledge graph, then answering from those paths, gives answers whose paths serve as the explanation (Section 5, Table 1) | The same idea, a path through stored relations as the explanation, without a model choosing the path |
| Ji et al., [Retrieval and Reasoning Processes for Multi-hop Question Answering](https://aclanthology.org/2026.groundlm-1.7/), GroundLM workshop at EMNLP 2026 | A survey of 252 papers: graph and knowledge graph indexes are reported to give more coherent evidence chains, at the cost of building and maintaining the graph; the authors call these tendencies, not causal claims (Section 5) | The cost they name is real here too: the ontology is hand curated |

## railway-tables: tables that run across pages

| Paper | What the authors report | How it relates |
| :--- | :--- | :--- |
| Smock et al., [PubTables-v2](https://arxiv.org/abs/2512.10888), arXiv 2025, accepted to WACV 2027 according to arXiv | 9,492 tables spanning up to 13 pages. The best model reading one page at a time scores 0.577 on cell content (GriTS_Con) against 0.931 for a model given the whole document; predicting whether a table continues onto the next page and merging lifts the page at a time model to 0.750 (Sections 4.5 and 4.6) | The same failure class: page by page extraction loses table structure at page breaks. It does not measure our exact failure (a page's first row read as column names) or count rows; our 10 of 13 rows is our own measurement |

## telecom-acronyms: domain abbreviations, and a model that picked a letter

| Paper | What the authors report | How it relates |
| :--- | :--- | :--- |
| Bornea et al., [Telco-RAG](https://arxiv.org/abs/2404.15939), arXiv 2024, accepted to IEEE Globecom 2024 according to arXiv | Telecom abbreviations are hard to represent in embedding space; adding definitions from the 3GPP vocabulary lifts abbreviation and term questions from 80.2% (no context) and 84.8% (standard retrieval) to 90.8% (Section III-B.1, Table II) | The same problem our benchmark poses: putting the row that defines an acronym in front of a model |
| Pouran Ben Veyseh et al., [What Does This Acronym Mean?](https://aclanthology.org/2020.coling-main.292/), COLING 2020 | On 62,441 acronym examples from scientific papers, the best model reaches F1 81.90 against 96.10 for humans (Table 3) | Acronym meaning is hard even with context. A result from before current language models |
| Zheng et al., [Large Language Models Are Not Robust Multiple Choice Selectors](https://arxiv.org/abs/2309.03882), ICLR 2024 | On 1,000 questions with 250 correct answers per letter, a widely used chat model picked C 32.3% of the time (Table 1); the bias comes mainly from a preference for option letters | The same kind of bias as our answer model, which picked C in 359 of 371 decisions. Ours is far stronger, in one small model; it is the reason we make no answer quality claim |
| Pezeshkpour and Hruschka, [Large Language Models Sensitivity to The Order of Options in Multiple-Choice Questions](https://aclanthology.org/2024.findings-naacl.130/), Findings of NAACL 2024 | Reordering the options opens an accuracy gap of about 13% to 85% across benchmarks. This is best minus worst over chosen orderings, a worst case spread, not a typical error rate (Section 3.1) | Why the benchmark reruns every option at every letter |

## ecommerce-rag: does the evidence reach the answer step

| Paper | What the authors report | How it relates |
| :--- | :--- | :--- |
| Tang and Yang, [MultiHop-RAG](https://arxiv.org/abs/2401.15391), arXiv preprint 2024 (no venue listed) | Over 2,556 news questions, the best retrieval setup reaches Hits@4 of 0.6625; their strongest model answers 0.56 correctly with retrieved passages and 0.89 with the gold evidence (Tables 5 and 6) | What reaches the final top k bounds the answer. Our bot gets all primary evidence into the top 20 for 62.5% of questions and the final top 4 for 31.8% |
| Gao et al., [Enabling Large Language Models to Generate Text with Citations](https://aclanthology.org/2023.emnlp-main.398/), EMNLP 2023 | On one long form dataset, even the best models lack complete citation support about half the time (Section 1, Table 6) | Evidence in view is necessary, not sufficient. We score retrieval, not citations |
| Liu et al., [Evaluating Verifiability in Generative Search Engines](https://aclanthology.org/2023.findings-emnlp.467/), Findings of EMNLP 2023 | In a human audit of four generative search engines, 51.5% of generated sentences were fully supported by their citations, and 74.5% of citations supported their sentence (Section 4.2) | The same point, from a human audit |
