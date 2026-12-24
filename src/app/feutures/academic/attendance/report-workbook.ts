// A small, uncompressed OOXML package. All user text is explicitly an inline string.
type Cell=string|number|null;
const encoder=new TextEncoder();
function crc32(bytes:Uint8Array){
  let crc=-1;
  for(const b of bytes){
    crc^=b;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return (crc^-1)>>>0;
}
function zip(files:Record<string,string>){
  const local:number[]=[],directory:number[]=[];
  const parts:Uint8Array<ArrayBuffer>[]=[];
  function word(dst:number[],...nums:number[]){
    for(const n of nums)dst.push(n&255,(n>>>8)&255);
  }
  function long(dst:number[],n:number){word(dst,n,n>>>16);}
  let offset=0;
  for(const [path,content] of Object.entries(files)){
    const name=encoder.encode(path),data=encoder.encode(content),crc=crc32(data);
    local.length=0;
    long(local,0x04034b50);long(directory,0x02014b50);word(directory,20);
    for(const dst of [local,directory]){
      word(dst,20,0,0,0,33);long(dst,crc);long(dst,data.length);long(dst,data.length);
      word(dst,name.length,0);
    }
    word(directory,0,0,0,0,0);long(directory,offset);directory.push(...name);
    parts.push(new Uint8Array(local),new Uint8Array(name),new Uint8Array(data));
    offset+=local.length+name.length+data.length;
  }
  const end:number[]=[],count=Object.keys(files).length;
  long(end,0x06054b50);word(end,0,0,count,count);long(end,directory.length);long(end,offset);word(end,0);
  return new Blob([...parts,new Uint8Array(directory),new Uint8Array(end)],
    {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function xml(s:string){
  return s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g,'').replace(/_x([0-9A-Fa-f]{4})_/g,'_x005F_x$1_')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}
export function workbook(rows:Cell[][],filename:string,rtl:boolean){
  const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const types='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const link=(type:string,target:string)=>`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`;
  const sheet=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>{
    const ref=String.fromCharCode(65+j)+(i+1);
    if(typeof v==='number')return `<c r="${ref}"><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xml(v??'—')}</t></is></c>`;
  }).join('')+'</row>').join('');
  const blob=zip({
    '[Content_Types].xml':`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${types}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${types}worksheet+xml"/></Types>`,
    '_rels/.rels':link('officeDocument','xl/workbook.xml'),
    'xl/workbook.xml':`<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="Attendance" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':link('worksheet','worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml':`<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0" rightToLeft="${rtl?1:0}"/></sheetViews><cols><col min="1" max="1" width="42" customWidth="1"/><col min="2" max="13" width="22" customWidth="1"/></cols><sheetData>${sheet}</sheetData></worksheet>`
  });
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
