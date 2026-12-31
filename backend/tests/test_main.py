from fastapi.testclient import TestClient
from main import app, lint_python
client = TestClient(app)
def test_health():
    assert client.get('/health').json() == {'status':'ok'}
def test_invalid_language():
    assert client.post('/review',json={'language':'invalid','code':'x'}).status_code == 422
def test_missing_key(monkeypatch):
    monkeypatch.delenv('GEMINI_API_KEY',raising=False)
    assert client.post('/review',json={'language':'python','code':'print(1)'}).status_code == 503
def test_lint():
    assert any(x['code']=='F821' for x in lint_python('print(undefined_name)'))

def test_lint_non_ascii():
    assert lint_python('x = "\U0001F680 \u0d2e"') == []
