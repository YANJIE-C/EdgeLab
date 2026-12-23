export function documentBytes(){
  const stream='BT /F1 14 Tf 52 680 Td (A small robot reads a blue book.) Tj 0 -33 Td (The model runs on a small device.) Tj ET'
  const parts=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 590 760] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream']
  let pdf='%PDF-1.5\n'
  const offsets=[]
  for(let i=0;i<parts.length;i++){offsets.push(pdf.length);pdf+=i+1+' 0 obj\n'+parts[i]+'\nendobj\n'}
  const xref=pdf.length
  return Buffer.from(pdf+'xref\n0 6\n0000000000 65535 f \n'+offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+'trailer << /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF')
}
