// Small, uncompressed OOXML workbook. Text cells never become formulas.
export interface ReportSheet{title:string;headers:string[];rows:string[][];numeric:number[]}
const encoder=new TextEncoder();
const xml=(s:string)=>s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function crc(data:Uint8Array){
 let v=-1;
 for(const byte of data){
   v^=byte;
   for(let j=0;j<8;j++)v=(v>>>1)^((v&1)?0xedb88320:0);
 }
 return (v^-1)>>>0;
}
function zip(files:Record<string,string>){
 const body:BlobPart[]=[],directory:BlobPart[]=[];
 let offset=0,size=0;
 for(const [key,value] of Object.entries(files)){
   const name=encoder.encode(key),data=encoder.encode(value),sum=crc(data);
   const header=new DataView(new ArrayBuffer(30));
   header.setUint32(0,0x04034b50,true);header.setUint16(4,20,true);header.setUint16(12,33,true);
   header.setUint32(14,sum,true);header.setUint32(18,data.length,true);header.setUint32(22,data.length,true);
   header.setUint16(26,name.length,true);
   const index=new DataView(new ArrayBuffer(46));
   index.setUint32(0,0x02014b50,true);index.setUint16(4,20,true);
   new Uint8Array(index.buffer).set(new Uint8Array(header.buffer,4),6);
   index.setUint32(42,offset,true);
   body.push(header.buffer,name,data);directory.push(index.buffer,name);
   offset+=30+name.length+data.length;size+=46+name.length;
 }
 const end=new DataView(new ArrayBuffer(22));
 end.setUint32(0,0x06054b50,true);end.setUint16(8,directory.length/2,true);end.setUint16(10,directory.length/2,true);
 end.setUint32(12,size,true);end.setUint32(16,offset,true);
 return new Blob([...body,...directory,end.buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
export function workbook(sheets:ReportSheet[],rtl:boolean){
 const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 const links='http://schemas.openxmlformats.org/package/2006/relationships';
 const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.';
 const files:Record<string,string>={};
 files['[Content_Types].xml']=`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${mime}sheet.main+xml"/>${sheets.map((_,i)=>`<Override PartName="/xl/worksheets/s${i}.xml" ContentType="${mime}worksheet+xml"/>`).join('')}</Types>`;
 files['_rels/.rels']=`<Relationships xmlns="${links}"><Relationship Id="root" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
 files['xl/workbook.xml']=`<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${sheets.map((s,i)=>`<sheet name="${xml(s.title.slice(0,31))}" sheetId="${i+1}" r:id="r${i}"/>`).join('')}</sheets></workbook>`;
 files['xl/_rels/workbook.xml.rels']=`<Relationships xmlns="${links}">${sheets.map((_,i)=>`<Relationship Id="r${i}" Type="${rel}/worksheet" Target="worksheets/s${i}.xml"/>`).join('')}</Relationships>`;
 sheets.forEach((s,i)=>{
   const rows=[s.headers,...s.rows].map((row,r)=>'<row>'+row.map((v,c)=>
     r>0&&s.numeric.includes(c)&&/^-?\d+(\.\d+)?$/.test(v)&&v.replace(/\D/g,'').length<=15
     ?`<c><v>${v}</v></c>`:`<c t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`).join('')+'</row>').join('');
   files['xl/worksheets/s'+i+'.xml']=`<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0" rightToLeft="${rtl?1:0}"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="${s.headers.length}" width="26" customWidth="1"/></cols><sheetData>${rows}</sheetData></worksheet>`;
 });
 return zip(files);
}
