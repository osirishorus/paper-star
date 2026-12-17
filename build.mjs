import {readFileSync as read,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const source=file=>read(new URL(file,import.meta.url),'utf8');
export function page(live=false) {
  const fonts=['Fraunces_700Bold','DMSans_400Regular','DMSans_700Bold'].map((f,i)=>
    '@font-face{font-family:'+(i?'DM':'Fraunces')+';font-weight:'+(i===1?400:700)+';src:url(data:font/ttf;base64,'+read(new URL('web/type/'+f+'.ttf',import.meta.url)).toString('base64')+') format("truetype")}').join('\n');
  const offline=live?'':['plugin/sample.js','plugin/engine.js'].map(f=>source(f).replace(/^export /gm,'')).join('\n');
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Paper Star · Toy drive</title>'+
  '<style>'+fonts+source('web/style.css')+'</style><body><main id="app"></main><dialog></dialog><div id="notice" role="status"></div>'+
  '<script type="module">const live='+live+';\n'+offline+'\n'+source('web/app.js')+'</script><!--\n'+
  ['dm-sans','fraunces'].map(f=>source('web/type/'+f+'-OFL.txt')).join('\n')+'--></body></html>';
}
if(import.meta.url===pathToFileURL(process.argv[1]).href) writeFileSync('Paper-Star.html',page());
