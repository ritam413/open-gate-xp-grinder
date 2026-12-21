# Running Open Notebook on Windows Without Docker

On an 8 GB RAM / tight-disk Windows laptop, running `lfnovo/open-notebook` natively saves roughly 5 to 10 GB of disk and 2 to 4 GB of idle VM RAM compared to Docker Desktop and WSL2.

You already have Git, Node.js, and `ffmpeg`. You only need `uv` and `surrealdb`.

## 1. Install `uv` and SurrealDB

Run in PowerShell:

```powershell
winget install astral-sh.uv
scoop install surrealdb
```

If you do not use Scoop, grab the Windows v2 `.exe` from the [SurrealDB releases page](https://github.com/surrealdb/surrealdb/releases) and place `surreal.exe` on your `PATH`.

## 2. Clone Open Notebook outside this repo

```powershell
mkdir "$HOME\Projects" -Force
cd "$HOME\Projects"
git clone https://github.com/lfnovo/open-notebook.git
cd open-notebook
uv sync
cd frontend; npm install; cd ..
```

## 3. Create Open Notebook's `.env`

```powershell
uv run python -c "import secrets; print(secrets.token_hex(32))"
copy .env.example .env
```

Set these values in `open-notebook\.env`:

```env
OPEN_NOTEBOOK_ENCRYPTION_KEY=<paste generated hex string>
SURREAL_URL=ws://127.0.0.1:8000/rpc
```

Use `127.0.0.1` instead of `localhost` to avoid Windows IPv6 loopback issues.

## 4. Start the local services

Open four terminals in `$HOME\Projects\open-notebook`:

1. SurrealDB:
   ```powershell
   surreal start --user root --pass root --bind 127.0.0.1:8000 rocksdb://surreal_data
   ```
2. API server (`http://127.0.0.1:5055`):
   ```powershell
   uv run python -m api.main
   ```
3. Background worker (check Open Notebook's README if the module path changed in your checkout):
   ```powershell
   uv run python -m commands.worker
   ```
4. Web UI (`http://127.0.0.1:8502`):
   ```powershell
   cd frontend
   npm run dev
   ```

## 5. Add your OpenRouter API key

Open `http://127.0.0.1:8502`, go to **Manage -> Models** (or **Settings**), add OpenRouter, and paste your key there. Open Notebook encrypts it with `OPEN_NOTEBOOK_ENCRYPTION_KEY` in SurrealDB instead of reading it from `docker-compose.yml`.

## 6. Connect our FastAPI worker

In this repo's `.env`, set:

```env
OPEN_NOTEBOOK_URL=http://127.0.0.1:5055
```

Check `GET http://127.0.0.1:8000/health` to confirm `open_notebook` reports reachable.
