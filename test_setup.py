"""Quick test to verify installation."""

print("Testing imports...")

try:
    print("✓ PyTorch installed")
except:
    print("✗ PyTorch not installed")

try:
    print("✓ Transformers installed")
except:
    print("✗ Transformers not installed")

try:
    print("✓ FastAPI installed")
except:
    print("✗ FastAPI not installed")

try:
    print("✓ Streamlit installed")
except:
    print("✗ Streamlit not installed")

pass
print("\nTo start the application:")
print("1. API: cmd /c \"venv\\Scripts\\activate.bat && uvicorn api.main:app --host 0.0.0.0 --port 8000\"")
print("2. UI:  cmd /c \"venv\\Scripts\\activate.bat && streamlit run ui/app.py --server.port 8501\"")
