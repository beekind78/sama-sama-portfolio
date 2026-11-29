import test from 'node:test';
import assert from 'node:assert/strict';
import {chatContent,chatPhoto,chatPreview,chatText,chatHighlight,chatOrder,chatVisibleProgress,chatMatches,chatIsRead,chatReply,chatReplyFrom,planChatSend,planChatEdit,planChatPin,planChatRead} from '../public/chat.js';
const message=()=>({...planChatSend(null,'maya','Hello'),id:'a',createdAt:{seconds:100},editedAt:null});
test('search highlight preserves text and escapes markup around and inside literal matches',()=>{assert.equal(chatHighlight('<img> Hello & HELLO','hello'),'&lt;img&gt; <mark>Hello</mark> &amp; <mark>HELLO</mark>');assert.equal(chatHighlight('<b>hi</b>','<b>'),'<mark>&lt;b&gt;</mark>hi&lt;/b&gt;');assert.equal(chatHighlight('a+b aab','a+b'),'<mark>a+b</mark> aab');assert.equal(chatHighlight('hello',' '),'hello');});
test('search highlight treats punctuation, brackets and emoji as literal content',()=>{for(const text of ['[a]','.*','(x)','a\\b','♡'])assert.equal(chatHighlight('before '+text+' after',text),'before <mark>'+text+'</mark> after');});
test('chat accepts multiline literal text and rejects empty, non-string and oversized messages',()=>{assert.equal(chatText('  Hello\n<b>world</b> ♡  '),'Hello\n<b>world</b> ♡');for(const v of ['', ' \n ',null,{},'a'.repeat(4001)])assert.throws(()=>chatText(v));assert.equal(chatText('a'.repeat(4000)).length,4000);});
test('send retry is idempotent only for matching original sender/text/revision',()=>{const m=message();assert.equal(planChatSend(m,'maya','Hello'),null);for(const [uid,text,revision] of [['adam','Hello',1],['maya','Different',1],['maya','Hello',2]])assert.throws(()=>planChatSend({...m,revision},uid,text));});
test('only the sender can edit and stale drafts cannot overwrite later text',()=>{const m=message();assert.throws(()=>planChatEdit(m,'adam','New',1));assert.throws(()=>planChatEdit(m,'maya','New',2));assert.equal(planChatEdit(m,'maya','Hello',1),null);assert.deepEqual(planChatEdit(m,'maya','New',1),{text:'New',revision:2,readBy:null,readAt:null,readRevision:0});});
test('pin has independent revision and leaves text, read state and send ordering unchanged',()=>{const m=message(),copy=structuredClone(m);assert.deepEqual(planChatPin(m,'adam',true,0),{pinned:true,pinRevision:1,pinnedBy:'adam'});assert.deepEqual(m,copy);assert.throws(()=>planChatPin(m,'adam',true,8));assert.equal(planChatPin(m,'adam',false,8),null);});
test('read is for a partner viewing the current message revision only',()=>{const m=message();assert.equal(planChatRead(m,'maya',1),null);assert.equal(planChatRead(m,'adam',2),null);const read={...m,...planChatRead(m,'adam',1)};assert.equal(chatIsRead(read),true);assert.equal(planChatRead(read,'adam',1),null);assert.equal(chatIsRead({...read,revision:2}),false);assert.equal(chatIsRead({...read,readBy:'maya'}),false);});
test('equal-time messages sort stably; search is literal and case insensitive',()=>{const m=message();assert.ok(chatOrder({...m,id:'a'},{...m,id:'b'})<0);assert.ok(chatOrder({...m,createdAt:{seconds:101}},m)>0);assert.equal(chatMatches({text:'Hello <script>\nDinner'},' SCRIPT> '),true);assert.equal(chatMatches({text:'Dinner'},'breakfast'),false);});

test('message order keeps Firestore nanoseconds within a millisecond',()=>{assert.ok(chatOrder({id:'z',createdAt:{seconds:1,nanoseconds:1}},{id:'a',createdAt:{seconds:1,nanoseconds:2}})<0);});
test('read visibility needs the whole short message or both ends of a tall message',()=>{const viewport={top:100,bottom:500};assert.deepEqual(chatVisibleProgress({top:120,bottom:200},viewport),{top:true,bottom:true});assert.deepEqual(chatVisibleProgress({top:510,bottom:600},viewport),{top:false,bottom:false});const first=chatVisibleProgress({top:100,bottom:900},viewport);assert.deepEqual(first,{top:true,bottom:false});assert.deepEqual(chatVisibleProgress({top:-300,bottom:500},viewport,first),{top:true,bottom:true});});

const photo={path:'media/maya/'+ 'a'.repeat(64)+'.jpg',type:'image/jpeg',size:123,width:640,height:480};
test('photo message supports an optional escaped caption and does not mutate input',()=>{const original=structuredClone(photo);assert.deepEqual(chatContent(' ',photo),{text:'',photo});assert.equal(chatContent(' <b>Hello</b> ',photo).text,'<b>Hello</b>');assert.deepEqual(photo,original);assert.equal(chatPreview({text:'',photo}),'Sent a photo');assert.equal(chatPreview({text:'Hi',photo}),'Photo · Hi');});
test('photo content rejects invalid metadata, remote links and oversized caption',()=>{for(const patch of [{path:'https://example.test/x.jpg'},{size:5242881},{width:0},{height:1601},{type:'image/svg+xml'}])assert.throws(()=>chatContent('',{...photo,...patch}));assert.throws(()=>chatContent('x'.repeat(4001),photo));assert.throws(()=>chatContent(null,photo));assert.throws(()=>chatContent('',null));assert.equal(chatPhoto({photo:{path:'bad'}}),null);});
test('photo send retry compares both text and immutable attachment',()=>{const m=planChatSend(null,'maya','',photo);assert.equal(planChatSend(m,'maya','',photo),null);assert.throws(()=>planChatSend(m,'maya',''));assert.throws(()=>planChatSend(m,'maya','',{...photo,path:'media/maya/'+'b'.repeat(64)+'.jpg'}));assert.throws(()=>planChatSend(null,'adam','',photo));});
test('only the sender can edit or clear a photo caption while preserving the photo',()=>{const m=planChatSend(null,'maya','Caption',photo),copy=structuredClone(m);assert.equal(planChatEdit(m,'maya','',1).text,'');assert.throws(()=>planChatEdit(m,'adam','',1));assert.throws(()=>planChatEdit(m,'maya','Next',2));assert.equal('photo' in planChatEdit(m,'maya','Next',1),false);assert.deepEqual(m,copy);});
test('old text-only messages still reject an empty edit and support old-style retry',()=>{const m=message();assert.throws(()=>planChatEdit(m,'maya','',1));assert.equal(planChatSend(m,'maya','Hello'),null);assert.equal('photo' in m,false);});

test('replies quote a real message and bound Unicode snippets without splitting emoji',()=>{
 const original={id:'old',senderId:'adam',text:'🙂'.repeat(121)};
 const saved=planChatSend(null,'maya','Reply',null,'old',original);
 assert.deepEqual(chatReply(saved),{messageId:'old',senderId:'adam',text:'🙂'.repeat(120),photo:false});
 assert.equal(chatReplyFrom({...original,id:'wrong/path'}),null);
 assert.equal(chatReply({reply:{...saved.reply,text:original.text}}),null);
 assert.throws(()=>planChatSend(null,'maya','Reply',null,'different',original),/original message is unavailable/);
});
test('reply retries keep the target identity and support a photo-only original',()=>{
 const original={...message(),text:'',photo};
 const saved=planChatSend(null,'adam','Nice photo',null,'a',original);
 assert.deepEqual(saved.reply,{messageId:'a',senderId:'maya',text:'',photo:true});
 assert.equal(planChatSend(saved,'adam','Nice photo',null,'a'),null);
 assert.throws(()=>planChatSend(saved,'adam','Nice photo'));
 assert.throws(()=>planChatSend(saved,'adam','Nice photo',null,'different'));
 assert.equal('reply' in planChatEdit(saved,'adam','Edited',1),false);
});
