import os
import sys
import time
import requests
from tqdm import tqdm
from shap_e.models.download import default_cache_dir

def download_resumable(url, file_path):
    os.makedirs(os.path.dirname(file_path), exist_ok=True)
    
    response = requests.head(url)
    total_size = int(response.headers.get('content-length', 0))
    
    downloaded_size = 0
    if os.path.exists(file_path):
        downloaded_size = os.path.getsize(file_path)
        
    if downloaded_size >= total_size and total_size > 0:
        print(f"File {os.path.basename(file_path)} is already fully downloaded! ({total_size / (1024*1024):.2f} MB)")
        return
        
    print(f"Resuming download for {os.path.basename(file_path)}...")
    print(f"Total size: {total_size / (1024*1024):.2f} MB")
    print(f"Already downloaded: {downloaded_size / (1024*1024):.2f} MB")
    print(f"Remaining: {(total_size - downloaded_size) / (1024*1024):.2f} MB")
    
    headers = {"Range": f"bytes={downloaded_size}-"}
    
    response = requests.get(url, headers=headers, stream=True)
    response.raise_for_status()
    
    mode = 'ab' if downloaded_size > 0 else 'wb'
    
    with open(file_path, mode) as f, tqdm(
        desc=os.path.basename(file_path),
        initial=downloaded_size,
        total=total_size,
        unit='B',
        unit_scale=True,
        unit_divisor=1024,
    ) as bar:
        for chunk in response.iter_content(chunk_size=8192*4):
            if chunk:
                f.write(chunk)
                bar.update(len(chunk))
                
    print(f"\n[SUCCESS] {os.path.basename(file_path)} download complete!")

def main():
    cache_dir = default_cache_dir()
    print(f"Using cache directory: {cache_dir}")
    
    # Correct URLs from Shap-E library
    models = {
        "transmitter.pt": "https://openaipublic.azureedge.net/main/shap-e/transmitter.pt",
        "text_cond.pt": "https://openaipublic.azureedge.net/main/shap-e/text_cond.pt",
    }
    
    max_retries = 10
    for name, url in models.items():
        file_path = os.path.join(cache_dir, name)
        
        for attempt in range(1, max_retries + 1):
            try:
                print(f"\n--- Model: {name} (Attempt {attempt}/{max_retries}) ---")
                download_resumable(url, file_path)
                break  # Success
            except Exception as e:
                print(f"\n[ERROR] Download interrupted: {e}")
                if attempt < max_retries:
                    print("Retrying in 5 seconds (will resume from where it left off)...")
                    time.sleep(5)
                else:
                    print("Failed after max retries.")
                    sys.exit(1)

if __name__ == "__main__":
    main()
