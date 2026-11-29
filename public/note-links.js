// Saved notes stay plain text. Only well-formed web links gain a local label.
const openingFor={')':'(',']':'[','}':'{'};
const closingFor={'(':')','[':']','{':'}'};
const instagramHosts=new Set(['instagram.com','www.instagram.com','m.instagram.com']);
const instagramTypes={reel:'Reel',reels:'Reel',p:'Post',stories:'Story',tv:'Video'};

function closingBalances(text) {
  const counts={')':0,']':0,'}':0};
  for(const character of text) {
    if(openingFor[character]) counts[character]++;
    if(closingFor[character]) counts[closingFor[character]]--;
  }
  return counts;
}

function trimProse(token, boundary) {
  if(/[?#]/.test(token)) {
    const closing=closingFor[boundary];
    // Query and fragment punctuation belongs to the URL unless it is a
    // closing wrapper paired with prose immediately before the URL.
    return closing&&token.endsWith(closing)&&closingBalances(token)[closing]>0
      ? token.slice(0,-1) : token;
  }
  if(!/[.,;:!)}\]]$/.test(token)) return token;
  const counts=closingBalances(token);
  let end=token.length;
  while(end>0) {
    const ending=token[end-1];
    if(/[.,;:!]/.test(ending)) end--;
    else if(openingFor[ending]&&counts[ending]>0) {
      counts[ending]--;
      end--;
    } else break;
  }
  return token.slice(0,end);
}

function linkLabel(url) {
  if(!instagramHosts.has(url.hostname)||url.port) return url.host;
  const parts=url.pathname.split('/').filter(Boolean);
  if(parts[0]==='share') parts.shift();
  const type=parts.length>1&&Object.hasOwn(instagramTypes,parts[0])&&instagramTypes[parts[0]];
  return type?('Instagram · '+type):'Instagram';
}

export function findNoteLinks(body) {
  const text=String(body??''),links=[];
  // The first capture keeps a URL within prose from also matching the
  // suffix of a non-web scheme (for example an embedded URL in a data URI).
  for(const match of text.matchAll(/(^|[\s([{<>"“”‘])(https?:\/\/[^\s<>"“”‘’]+)/gi)) {
    const [,boundary,token]=match;
    const href=trimProse(token,boundary);
    const authority=href.match(/^https?:\/\/([^/?#]+)/i)?.[1];
    if(!authority||authority.includes('@')||/[\\\u0000-\u001f\u007f-\u009f]/.test(href)) continue;
    let url;
    try { url=new URL(href); } catch { continue; }
    if(!url.hostname||url.username||url.password) continue;
    const start=match.index+boundary.length;
    links.push({href,label:linkLabel(url),start,end:start+href.length});
  }
  return links;
}
