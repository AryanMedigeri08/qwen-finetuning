# React support workspace

Use Python 3.10 and Node.js 20.19+ (20.x) or 22.12+. Run these commands from the repository root.

```powershell
python -m pip install -r requirements.txt -r requirements-web.txt
npm --prefix frontend ci
npm --prefix frontend run build
$env:SAHAYAK_DEMO = "1"
python -m uvicorn sahayak.web:app --host 127.0.0.1 --port 8000
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). The API seeds the fictional account database on first use. Use a fresh path in `SAHAYAK_DB` to reset the demo records for a walkthrough.

For frontend development, run `npm --prefix frontend run dev` in a second terminal and open the URL printed by Vite. It proxies `/api` to port 8000. Set `SAHAYAK_API_URL` before starting Vite if the API uses another address.

## Fine-tuned Qwen

Clear `SAHAYAK_DEMO` before launching the API to use the model. The first turn loads the configured model and policy index. Use `SAHAYAK_LOCAL_SERVER` for the existing llama.cpp setup, or the standard Transformers configuration with `SAHAYAK_BASE`, `SAHAYAK_ADAPTER`, and optional `SAHAYAK_NF4=1`. The existing [CPU inference guide](LOCAL_INFERENCE.md) covers the local llama.cpp setup.

## Walk through a query

1. Select demo account `C0001` and choose **Refund timelines**. The classifier selects **Knowledge**. The query visits policy search, Qwen if configured for that turn, and verification. The sourced answer appears in chat after the return animation.
2. Send `Please cancel order KK-10001` using a fresh demo database. The classifier selects **Action**. The reply asks you to confirm. Confirm the action to run the write tool, then open **Records** to see the cancellation and refund.
3. Send an off-topic question to follow the **Direct** route. Use **View trace** on an earlier reply to inspect that turn again. On a narrow screen, open the trace from the button beside **Support chat**.

The stage badges show measured execution time. Query receipt measures from browser submission to server acceptance. Runtime preparation includes queue time and first-turn initialization. Router and agent stages include time spent in their nested tools or model calls. Runtime totals cover server acceptance through reply preparation. The frontend reads the stream as it arrives and adds a short per-edge animation before revealing the reply.

The workspace uses one API process for its in-memory conversation state. Launching a new chat or switching accounts starts a fresh conversation. Turn IDs allow a dropped connection to replay a recent response without repeating a confirmed account action.

## Check the integration

```powershell
python -m pip install -r requirements-eval.txt -r requirements-web.txt
python -m pytest -q
npm --prefix frontend test
npm --prefix frontend run build
```
