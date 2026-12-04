"""Download data only (no malware executables). Verify SHA256 against the recorded run."""
from pathlib import Path
from urllib.request import urlopen,Request
import json,hashlib
ROOT=Path(__file__).resolve().parent
D=ROOT/'data'; D.mkdir(exist_ok=True); (D/'iot23').mkdir(exist_ok=True)
EXPECTED=json.loads((ROOT/'output/network_results.json').read_text())['source_hashes']
def fetch(url,path):
    if not path.exists():
        with urlopen(Request(url,headers={'User-Agent':'HFME-research/1.0'}),timeout=120) as r:
            tmp=path.with_suffix('.partial')
            with tmp.open('wb') as f:
                while b:=r.read(1024*1024): f.write(b)
            if hashlib.sha256(tmp.read_bytes()).hexdigest()!=EXPECTED[path.name]: raise RuntimeError('Source hash mismatch: '+path.name)
            tmp.rename(path)
    if hashlib.sha256(path.read_bytes()).hexdigest()!=EXPECTED[path.name]: raise RuntimeError('Source hash mismatch: '+path.name)
def main():
    # Discover exact named CSV in pinned Hugging Face mirror.
    endpoint='https://huggingface.co/api/datasets/codymlewis/TON_IoT_network/tree/ed5bc29?recursive=true'
    with urlopen(endpoint,timeout=60) as r: entries=json.load(r)
    candidate=next(e['path'] for e in entries if e.get('lfs',{}).get('oid')==EXPECTED['ton.csv'])
    fetch('https://huggingface.co/datasets/codymlewis/TON_IoT_network/resolve/ed5bc29/'+candidate,D/'ton.csv')
    for n in (3,20,21,34,42,44):
        fetch(f'https://mcfp.felk.cvut.cz/publicDatasets/IoT-23-Dataset/IndividualScenarios/CTU-IoT-Malware-Capture-{n}-1/bro/conn.log.labeled',D/'iot23'/f'{n}.log')
if __name__=='__main__': main()
