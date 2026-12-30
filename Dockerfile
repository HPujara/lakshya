# CPU training environment. Only mounted, private data are read at run time.
FROM python:3.12-slim
WORKDIR /workspace
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
COPY requirements.txt .
RUN python -m pip install --no-cache-dir --index-url https://download.pytorch.org/whl/cpu torch==2.15.0 && python -m pip install --no-cache-dir -r requirements.txt
COPY research/fund_panel.py research/train_funds.py ./research/
CMD ["sh","-c","python research/fund_panel.py && python research/train_funds.py --mlflow"]
