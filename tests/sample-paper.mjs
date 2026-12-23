import {mkdtempSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'

// Two pages, generated for reading, text selection, note linking and range tests.
// The temporary PDF is owned by this test process only.
export function useDemoPaper(){
  const target=join(mkdtempSync(join(tmpdir(),'edgelab-reading-')),'EdgeLab Sample Reader.pdf')
  const page=id=>'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 590 760] /Resources << /Font << /F1 5 0 R >> >> /Contents '+id+' 0 R >>'
  function content(title){
    const stream='BT /F1 14 Tf 52 680 Td ('+title+') Tj 0 -28 Td (A small model runs on the local device.) Tj ET'
    return '<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'
  }
  const parts=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',page(6),page(7),'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',content('Observe the time window.'),content('Check the second window before recording the result.')]
  let pdf='%PDF-1.5\n'
  const offsets=[]
  for(const part of parts){offsets.push(pdf.length);pdf+=offsets.length+' 0 obj\n'+part+'\nendobj\n'}
  const end=pdf.length
  pdf+='xref\n0 8\n0000000000 65535 f \n'+offsets.map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')
  writeFileSync(target,pdf+'trailer << /Size 8 /Root 1 0 R >>\nstartxref\n'+end+'\n%%EOF')
  process.env.EDGELAB_PAPER=target
}
