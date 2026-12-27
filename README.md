# Model Compare Studio

[Русский](README.ru.md) · Node.js 22+ · No dependencies · MIT

Compare two or three text models on the same prompt. See each response, elapsed time, finish reason and token count when available. A failed model leaves the other answers visible.

![Illustrative train connection example](preview.png)

## Start with the offline example

Download and extract this repository. In its directory run **node server.mjs** and open the printed loopback URL. The train example uses handwritten answers. You can hide names and export a JSON report. No external calls are made in this mode.

## Compare your own prompt

1. Supply **API429_API_KEY** in the server environment through your secret manager. Keep it out of prompts, files and command history. Run **node server.mjs --live** on your own trusted computer.
2. Open the printed URL. Enter two or three distinct chat model IDs or load suggestions from the API. Some catalog entries cannot answer text prompts.
3. Try “Explain a 429 error to a customer in two sentences.” Review your model choices and prices before confirming. Run once. Each selected model receives a separate, potentially billable [Chat Completions request](https://api429.com/en/docs/api-reference/chat-completions?utm_source=github&utm_medium=referral&utm_campaign=model-compare-studio&utm_content=en).
4. Export before starting another run. With exactly two successful responses, export a case for [Blind Answer Lab](https://github.com/api429/blind-answer-lab). Both exports include the original prompt and model names. Hiding names here keeps the input order. Use the lab for randomized voting.

## Boundaries

Single user, local machine only. No user authentication. Never expose the server through a tunnel or shared proxy. Local programs could use the running server. Stop it with Ctrl+C. The browser never needs the key. The server keeps no history. Never put private data in prompts.

One batch at a time, up to 10,000 UTF-16 units per prompt. Each parallel non-streaming request asks for at most 768 output tokens, waits up to 60 seconds and has no automatic retries. A timeout or closing a tab can still incur costs. Responses above 2 MiB or answers above 30,000 UTF-16 units are rejected. Inspect finish reasons for truncation. Latency includes network time. One answer cannot establish general model quality.

Run **node --test** to check the local HTTP interface with an in-memory API substitute. Tests require no credentials.
