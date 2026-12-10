import json, subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[1]
client=root/'.recovery/runtime/mariadb-10.4.32-winx64/bin/mysql.exe'
args=[str(client),'--no-defaults','--host=127.0.0.1','--port=33079','--user=root','--default-character-set=utf8mb4','--batch','--raw','--skip-column-names','cadsolution']
def query(sql):
    return subprocess.check_output(args+['-e',sql]).decode('utf-8').splitlines()
data={}
for table in query('SHOW TABLES'):
    cols=[row.split('\t')[0] for row in query(f'SHOW COLUMNS FROM `{table}`')]
    expr=','.join("'"+c+"',`"+c+"`" for c in cols)
    data[table]=[json.loads(row) for row in query(f'SELECT JSON_OBJECT({expr}) FROM `{table}`')]
(root/'private-imports/cadsolution-original.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({k:len(v) for k,v in data.items()},indent=2))
for table in ['customers','products','invoices','invoice_items','quotations','payments']:
    print(table, json.dumps(data[table][:1],ensure_ascii=True))
