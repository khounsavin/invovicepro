import json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
data=json.loads((root/'private-imports/cadsolution-original.json').read_text(encoding='utf-8'))
customers={c['id']:c for c in data['customers']}
clients=[dict(id=f"cadsolution-client-{c['id']}",name=c['name'],email=c['email'] or '',address=c['billing_address'] or '',phone=c['phone'] or '',initials=''.join(p[0] for p in c['name'].split())[:2].upper(),legacy=c) for c in data['customers']]
products=[dict(id=f"cadsolution-product-{p['id']}",name=p['name'],sku=p['sku'] or '',category=p['type'],unitPrice=p['unit_price'],stockQuantity=0,lowStockThreshold=0,status='Active',trackInventory=False,description=p['description'] or '',legacy=p) for p in data['products']]
def document(row,table):
    c=customers[row['customer_id']]
    items=[]
    parent='invoice_id' if table=='invoices' else 'quotation_id'
    for item in data['invoice_items' if table=='invoices' else 'quotation_items']:
        if item[parent]!=row['id']: continue
        items.append(dict(id=f"cadsolution-{parent}-{item['id']}",productId=f"cadsolution-product-{item['product_id']}" if item['product_id'] else None,description='\n'.join(filter(None,[item['name'],item['description']])),qty=item['quantity'],rate=item['unit_price'],amount=round(item['quantity']*item['unit_price'],2),legacy=item))
    subtotal=sum(i['amount'] for i in items)
    status=row['status'].upper()
    allowed=['DRAFT','PAID','OVERDUE','PENDING'] if table=='invoices' else ['DRAFT','SENT','ACCEPTED','DECLINED','EXPIRED']
    if status not in allowed: raise ValueError(f'Unsupported status: {status}')
    if row['shipping_total'] or any(i['legacy']['discount_total'] for i in items): raise ValueError('Document requires additional shipping/line-discount support')
    result=dict(id=row['invoice_number' if table=='invoices' else 'quotation_number'],clientName=c['name'],clientEmail=c['email'] or '',billingAddress=c['billing_address'] or '',amount=row['grand_total'],status=status,items=items,notes=row['notes'] or '',terms=row['terms'] or '',taxRate=round(row['tax_total']/subtotal*100,8) if subtotal else 0,taxAmount=row['tax_total'],discount=row['discount_total'],currency=row['currency'],legacy=row)
    if table=='invoices': result.update(issueDate=row['issue_date'],date=row['issue_date'],dueDate=row['due_date'])
    else: result.update(quoteDate=row['quote_date'],validUntil=row['valid_until'])
    assert abs(subtotal+result['taxAmount']-result['discount']-result['amount'])<.01
    return result
business=['customers','products','invoices','invoice_items','quotations','quotation_items','payments']
backup=dict(version=2,source='cadsolution-2026-07-16',clients=clients,products=products,invoices=[document(r,'invoices') for r in data['invoices']],quotations=[document(r,'quotations') for r in data['quotations']],legacyArchive={t:data[t] for t in business})
for key in ['clients','products','invoices','quotations']:
    assert len({r['id'] for r in backup[key]})==len(backup[key])
text=json.dumps(backup,ensure_ascii=False,indent=2)
(root/'private-imports/cadsolution-import.json').write_text(text,encoding='utf-8')
(root/'src/cadsolution-import.json').write_text(text,encoding='utf-8')
print(json.dumps({k:len(backup[k]) for k in ['clients','products','invoices','quotations']}))
