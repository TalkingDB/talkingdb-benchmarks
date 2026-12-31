# Railway tables: rows lost at a page break

Standard PDF table extraction drops the first row of every new page. TalkingDB puts those rows back, so a plain question gets the whole answer. Free and open source.

![Same question, without and with the fix](images/query-fails-and-succeeds.png)

## Try it in three steps

Linux or WSL, about ten minutes, CPU only ([what you need](#run-it-yourself)).

```bash
git clone https://github.com/TalkingDB/talkingdb-benchmarks.git && cd talkingdb-benchmarks/railway-tables
bash setup.sh
bash run.sh your.pdf "your question" --row-id "REQ-\d+"
```

`--row-id` says what a row ID looks like in your table ([examples](#try-it-on-your-own-documents)). You get the matching rows, each with its page. To rerun our result instead, type `bash run.sh` ([what it checks](#the-result)).

More detail: [how it works](#how-it-works), [where rows go missing](#where-rows-go-missing), [the result](#the-result), [the questions and expected answers](#questions-and-expected-answers), [the documents](#the-documents), [limits](#limits-plainly).

## How it works

![What happens between the PDF and the answer](images/how-it-works.png)

1. **Read the tables.** An open source PDF table extractor reads pages 1 to 4: no OCR, accurate table mode, CPU only ([extract.py](pipeline/extract.py); exact version in [requirements-extract.txt](requirements-extract.txt)). Its output is saved in [results/extraction-raib-pages-1-4.json](https://huggingface.co/datasets/TalkingDB/railway-tables/blob/main/results/extraction-raib-pages-1-4.json), so you can check every later step without running it.
2. **Fix the page breaks.** The extractor marks the first row of each new page as column names. A row that holds a row ID, here a recommendation number such as `13/2024/03`, is kept as data whatever that mark says, and a table on the next page joins the one before it when its first row is data ([join_pages.py](pipeline/join_pages.py)). Then each page is checked against its own text: every recommendation number printed on a page must appear the same number of times in that page's rows. Without the fix that flags exactly the 3 lost rows; with it, all 149 rows match ([check_rows.py](pipeline/check_rows.py)).
3. **Index and ask.** TalkingDB TTT indexes every row with its column names and the page it came from, then answers five plain English questions, such as "Which recommendations did RAIB report 13/2024 make, who must act on each and what is its status?" ([ask.py](pipeline/ask.py)).
4. **Score exactly.** A row counts only with the exact recommendation number, the right organisation that must act and the right page. One lookup asks about a report that does not exist; any row returned for it fails. Only the results that fit in 300 words count. No language model writes or judges anything ([score.py](pipeline/score.py)).

## Where rows go missing

![Where rows go missing at a page break](images/lost-rows.png)

It is not only the lost rows. Every row that survives standard extraction carries wrong or merged column names: on pages 2 to 4 the lost row becomes the column names for the 111 rows below it, and on page 1 eight printed columns come out as six. The page break fix keeps that row as data, so pages 2 to 4 line up with the printed column names again. The names themselves are typed in, or passed with `--columns`; page 1 stays merged (limit 3).

![The rows that survive get the wrong labels](images/wrong-column-names.png)

## The result

Five lookups on pages 1 to 4 of the index, 13 expected rows ([cases](cases/raib-lookups.json), [full results](results/results.json)).

| | Rows that survive extraction | Rows TTT returns within 300 words | Lookups complete | Wrong rows |
| :--- | :--- | :--- | :--- | :--- |
| Standard extraction | 10 of 13 | 10 of 13 | 2 of 5 | 0 |
| With the TalkingDB page break fix | **13 of 13** | **13 of 13** | **5 of 5** | **0** |

Same search in both rows. The only difference is the page break fix, so the three missing rows are lost at extraction, before any search runs. For example, "Which recommendations did RAIB report 13/2024 make, who must act on each and what is its status?" gets 2 of its 3 rows without the fix and all 3 with it (picture at the top).

![What TalkingDB returns](images/talkingdb-answer.png)

## Questions and expected answers

These are the exact questions TTT gets, and what a complete answer must contain ([RAIB cases](cases/raib-lookups.json), [ORR questions](cases/orr-questions.json)). A row counts only with the exact recommendation number, the organisation that must act and the page. Each returned row also carries its status. It is not part of the score above; 9 of 13 are right (limit 3).

**Long tables, [RAIB index](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/raib-recommendations-index.pdf), pages 1 to 4.** These five give the result above.

| Question | Expected rows |
| :--- | :--- |
| Which recommendations did RAIB report 13/2024 make, who must act on each and what is its status? | 13/2024/01 Network Rail, page 1; 13/2024/02 Dundee City Council, page 1; 13/2024/03 RSSB, page 2 |
| Which recommendations did RAIB report 01/2024 make, who must act on each and what is its status? | 01/2024/01 Network Rail, page 2; 01/2024/02 Network Rail, page 2; 01/2024/03 Network Rail, page 2; 01/2024/04 Network Rail, page 3 |
| Which recommendations did RAIB report 14/2023 make, who must act on each and what is its status? | 14/2023/01 VTG, page 3; 14/2023/02 GB Railfreight, page 3; 14/2023/03 RSSB, page 3 |
| Who must implement RAIB recommendation 07/2023/04 and what is its status? | 07/2023/04 Environment Agency, page 3; 07/2023/04 Natural Resources Wales, page 3; 07/2023/04 Network Rail, page 4 |
| Which recommendations did RAIB report 99/1999 make? | Nothing. Any row returned for this report fails |

**Distant evidence, [ORR report](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf).** Included for the next release; their runner is not here yet ([limit 5](#limits-plainly)).

| Question | Expected answer | Pages that prove it |
| :--- | :--- | :--- |
| What was the quarterly passenger journey total, and which table in the data index lists passenger journeys by operator? | 466 million journeys. Table 1223 lists quarterly passenger journeys by operator. | [1](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=1) or [3](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=3) and [22](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=22) |
| How many passenger journeys were reported in the latest quarter, and how does Annex 1 count a trip involving a change of train? | 466 million journeys. Each train used is counted as a separate journey. | [1](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=1) or [3](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=3) and [15](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=15) |
| Why was the Other ticket type omitted from the revenue chart, and which table in the data index supplies those values? | The category includes refunds and miscellaneous items that can lead to negative values. The quarterly ticket type revenue series is Table 1212. | [12](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=12) and [22](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=22) |
| For Table 1233, why did the operator figures change in July to September 2025 and what does the data index say that series measures? | Govia Thameslink Railway supplied revised figures. Table 1233 tracks quarterly passenger kilometres by operator. | [20](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=20) and [22](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=22) |
| What was the total distance travelled by passengers in the latest quarter and the change from the comparable prior year quarter? | 16.7 billion passenger kilometres, up 3% from 16.2 billion. | [1](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=1) or [6](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=6) |
| Which billing system supplied the actual passenger train and vehicle kilometre data and who provided the data? | The Track Access Billing System (TABS). Network Rail provided the data. | [19](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf#page=19) |

## The documents

The two PDFs and the saved extraction output are stored on [Hugging Face](https://huggingface.co/datasets/TalkingDB/railway-tables), not in git. `setup.sh` downloads them from the pinned dataset commit [`036eaa6`](https://huggingface.co/datasets/TalkingDB/railway-tables/tree/036eaa607fecf78a69540096469405b0fe22df0e) and checks each one against its SHA-256 in [DATA.txt](DATA.txt); `python3 fetch_data.py` does the same on its own.

Both are public UK government publications, used under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Contains public sector information licensed under the Open Government Licence v3.0.

| Document | What it tests | Source | SHA-256 |
| :--- | :--- | :--- | :--- |
| [Index of RAIB recommendations](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/raib-recommendations-index.pdf), Rail Accident Investigation Branch, pages 1 to 4 | One table running across many pages; several rows per report; a recommendation with three organisations that must act | [GOV.UK](https://www.gov.uk/government/publications/index-of-raib-recommendations) | `e07edb0f606e86cbdc2e75e845703251fb484f8952f3df6ab0a8000ee82e706f` |
| [Passenger rail usage, October to December 2025](https://huggingface.co/datasets/TalkingDB/railway-tables/resolve/main/documents/orr-passenger-rail-usage-oct-dec-2025.pdf), Office of Rail and Road | Questions whose answer needs a section named elsewhere, such as Annex 1 ([questions](cases/orr-questions.json)) | [ORR data portal](https://dataportal.orr.gov.uk/media/2hto1os3/passenger-rail-usage-oct-dec-2025.pdf) | `aa769ae7dac8525a3625dc9db3a01486431313b30d8d0d74700b9df173351a10` |

## Run it yourself

Linux or WSL, with `git` and [uv](https://docs.astral.sh/uv/). CPU only; setup takes about ten minutes the first time.

```bash
git clone https://github.com/TalkingDB/talkingdb-benchmarks.git
cd talkingdb-benchmarks/railway-tables
bash setup.sh
bash run.sh
```

`run.sh` runs the self checks, the five lookups through TTT, rewrites `results/results.json` and redraws the images. Only want the first part? `python3 fetch_data.py && python3 pipeline/benchmark.py` needs nothing but Python 3.

## Try it on your own documents

```bash
bash run.sh your.pdf "your question" --row-id "PATTERN" --columns "Name 1,Name 2,Name 3"
```

`--row-id` is a regular expression for the ID each data row carries. Examples: `\d{2}/\d{4}/\d+` for these recommendations, `REQ-\d+` for a requirements register, `\d+(\.\d+)+` for clause numbers. `--columns` names the columns of the widest table layout. You get the top rows with their page, so you can check each one against your PDF.

If it fails on your document, we would like to see where. Please [open an issue](https://github.com/TalkingDB/talkingdb-benchmarks/issues) with the page and what you expected.

## Limits, plainly

1. One document, four pages, five lookups, 13 rows. A development set, not a general accuracy figure.
2. The fix finds data rows by the row ID you give. A different table with the same ID format that starts at the top of the next page would be joined too.
3. When pages come out with different column counts (page 1 here has 6 columns, later pages 8), rows keep their cells in order, so column names may not line up on the narrower page. The values and the page are still right, but a value can sit under the wrong name. Of the 13 expected rows, 9 have their status under the right name: two on page 1 are shifted by the merged columns, and two on page 3 lose the word "Response" to the next column.
4. TTT's own PDF reader loses these rows today, which is why step 1 uses an open source extractor. We are fixing that.
5. Retrieval only: nothing writes an answer. The ORR questions are included, but their runner is not in this release; today TTT finds the full evidence for 4 of the 6.
6. The check against the page text needs a text layer, so it cannot check a scanned page. It says nothing about column labels, and a swap of two values inside one column passes it.
7. There is no sum check yet, because these pages print no totals. Where a table prints one, adding up each column checks completeness and column labels at once, since a value under the wrong heading breaks that column's sum ([a re-scoring of scanned government tables](https://github.com/fulton-ring/agent-content-demos/issues/328)); a swap inside one column passes that too. A total read correctly says nothing about the rows above it until they are added up ([long invoices that came back with about half their rows](https://github.com/dgml-io/dgml/issues/262)). Both were scored against keys their authors built, so they are leads rather than measurements. [drb995](https://github.com/drb995) pointed us to them in [discussion 7](https://github.com/TalkingDB/talkingdb-benchmarks/discussions/7).

## Files

| Path | What it is |
| :--- | :--- |
| `documents/` | The two public PDFs, downloaded from Hugging Face by `fetch_data.py` |
| `fetch_data.py`, `DATA.txt` | Downloads the data files and checks them by SHA-256 |
| `cases/` | The five lookups with expected rows, and the six ORR questions |
| `pipeline/extract.py` | Step 1, read tables from a PDF |
| `pipeline/join_pages.py` | Step 2, the page break fix, with a self check |
| `pipeline/check_rows.py` | Checks each page's rows against the page's own text, with a self check |
| `pipeline/ask.py` | Step 3, index rows in TTT and ask |
| `pipeline/score.py` | Exact scoring, with a self check |
| `pipeline/benchmark.py` | Runs the five lookups with and without the fix |
| `pipeline/make_images.py` | Draws the images from the PDF and the results |
| `results/` | The results; the saved extraction output is downloaded like the PDFs |
| `setup.sh`, `run.sh`, `TTT_COMMITS.txt` | Setup and run; TTT is pinned to the commits listed |
| `DATASET_CARD.md` | The description shown on the Hugging Face dataset page |

Built by Aaron Sequeira at [TalkingDB](https://talkingdb.io/). Code under [AGPL-3.0](../LICENSE).
