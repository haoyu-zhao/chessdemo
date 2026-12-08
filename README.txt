CHESS STUDIO

Homepage: https://haoyu-zhao.github.io/chessdemo/
Chess Reasoning Harness: https://haoyu-zhao.github.io/chessdemo/annotate/harness-method.html
Chess Annotation Studio: https://haoyu-zhao.github.io/chessdemo/annotate/
Queen version: https://haoyu-zhao.github.io/chessdemo/queen.html
Stockfish + Gemini version: https://haoyu-zhao.github.io/chessdemo/stockfish/

This repository hosts the chess interface on GitHub Pages. Inference runs on
an H100 server using the official princeton-nlp/queen_pawn-8 checkpoint, bundled
inference implementation, and default generation settings. The UI supports
Chinese and English; explanations retain the original model's English output.

Open an invitation link from the maintainer, choose white or black, and play.
Every model move has its explanation, original output, and predicted variation.
Games can be reviewed and exported as PGN or JSON. The paper's 2697 rating is
not an independent evaluation of this deployed demo. Explanations can be wrong.

The main branch contains only public static assets and a public backend address.
The connection branch's endpoint.json is maintained automatically by the server.
The browser refreshes it when the backend tunnel changes, keeping this website
URL stable. Browser sessions and saved games survive backend hostname changes.
The backend still depends on the server, GPU allocation, and network availability.

Invitation codes, API authentication sessions, deploy private keys, user games,
model weights, and server credentials are not stored in this repository.

Upstream paper: https://arxiv.org/html/2610.03695v1
Model: https://huggingface.co/princeton-nlp/queen_pawn-8
Code: https://github.com/queen-project/queen

Chess piece SVGs: Wikimedia Cburnett, via python-chess (GPL; included license).
https://python-chess.readthedocs.io/en/latest/svg.html
Noto Sans SC font subset: SIL Open Font License, static/fonts/OFL.txt.
The Queen model and weights are not redistributed by this frontend repository.

The separate Stockfish page keeps the same UI. Stockfish 19 computes the move,
evaluation and variations; google/gemini-4-argon explains that fixed engine
evidence in English. The two versions keep separate saved games in the browser.
Gemini cannot change Stockfish moves. If its API is unavailable, the page labels
the missing explanation explicitly and keeps the Stockfish move.
The API credential is held on the server and is never included in this repo.
The Stockfish variant needs server CPU and a funded Gemini API credential.
Stockfish: https://stockfishchess.org/ (engine runs on the server, not distributed here).

ANNOTATED BOOK POSITIONS

100-position browser: https://haoyu-zhao.github.io/chessdemo/sample-100/

This separate, English-only static page browses data_sample_100.zip, preserving
the original 100 annotations and sampling manifest. It includes book/concept
filters, before/after move previews, local favorites, source details and share
links. All moves and derived FENs were validated with python-chess. It requires
no backend or invitation code. The existing annotation studio is unchanged
apart from a navigation link to this collection.
