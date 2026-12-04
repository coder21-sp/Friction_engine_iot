from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryFile
from urllib.request import Request,urlopen
import struct
import pyarrow.parquet as pq
REV='bc3fc53b0537cf558f404cf379434b925d14233a'
ROOT=Path(__file__).parent/'data'
def get(split,size):
    url=f'https://huggingface.co/datasets/lacg030175/CIC-IoT-2023-neto-full/resolve/{REV}/random/{split}-00000-of-00001.parquet'
    def region(start,end):
        assert 0<=start<=end<size and end-start<48*1024**2
        req=Request(url+f'?range={start}-{end}',headers={'Range':f'bytes={start}-{end}'})
        with urlopen(req,timeout=75) as r:
            if r.status!=206 or r.headers['Content-Range']!=f'bytes {start}-{end}/{size}': raise IOError('Server did not honor requested range')
            b=r.read(end-start+2)
        assert len(b)==end-start+1
        return b
    tail=region(size-8,size-1); assert tail[4:]==b'PAR1'
    foot=size-8-struct.unpack('<I',tail[:4])[0]
    with TemporaryFile() as f:
        f.write(b'PAR1');f.seek(foot);f.write(region(foot,size-1))
        pf=pq.ParquetFile(f); g=pf.metadata.row_group(0); end=max((c.dictionary_page_offset if c.has_dictionary_page else c.data_page_offset)+c.total_compressed_size for c in (g.column(j) for j in range(g.num_columns)))
        f.seek(0);f.write(region(0,end-1)); t=pq.ParquetFile(f).read_row_group(0)
        t.to_pandas().to_csv(ROOT/f'cic_{split}.csv',index=False); print(split,t.num_rows,flush=True)
if __name__=='__main__':
    ROOT.mkdir(exist_ok=True)
    with ThreadPoolExecutor(2) as ex:
        list(ex.map(lambda x:get(*x),[('train',1302263473),('test',325538007)]))
