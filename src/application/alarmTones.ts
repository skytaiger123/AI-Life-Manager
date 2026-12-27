export const BUILTIN_TONES=[
 {id:'soft',label:'柔和聲'},
 {id:'standard',label:'標準響鈴'},
 {id:'urgent',label:'重要急促聲'},
] as const
export const SAMPLE_TONES=[
 {id:'mp3-06',label:'流行電子',url:'/assets/alarm-06.mp3',group:'流行音樂'},
 {id:'mp3-07',label:'水晶輕音',url:'/assets/alarm-07.mp3',group:'流行音樂'},
 {id:'mp3-08',label:'未來舞曲',url:'/assets/alarm-08.mp3',group:'流行音樂'},
 {id:'mp3-09',label:'歡樂節拍',url:'/assets/alarm-09.mp3',group:'流行音樂'},
 {id:'mp3-10',label:'晨間活力',url:'/assets/alarm-10.mp3',group:'流行音樂'},
 {id:'mp3-11',label:'小狗汪汪',url:'/assets/alarm-11.mp3',group:'動物音效'},
 {id:'mp3-12',label:'小貓喵喵',url:'/assets/alarm-12.mp3',group:'動物音效'},
 {id:'mp3-13',label:'小鳥啾啾',url:'/assets/alarm-13.mp3',group:'動物音效'},
 {id:'mp3-14',label:'鴨子嘎嘎',url:'/assets/alarm-14.mp3',group:'動物音效'},
 {id:'mp3-16',label:'時尚爵士',url:'/assets/alarm-16.mp3',group:'流行音樂'},
 {id:'mp3-17',label:'潮流嘻哈',url:'/assets/alarm-17.mp3',group:'流行音樂'},
 {id:'mp3-18',label:'復古電子',url:'/assets/alarm-18.mp3',group:'流行音樂'},
 {id:'mp3-19',label:'熱帶舞曲',url:'/assets/alarm-19.mp3',group:'流行音樂'},
 {id:'mp3-20',label:'活力搖滾',url:'/assets/alarm-20.mp3',group:'流行音樂'},
] as const
export type AlarmTone=typeof BUILTIN_TONES[number]['id']|typeof SAMPLE_TONES[number]['id']
export function sampleTone(tone:AlarmTone){return SAMPLE_TONES.find(x=>x.id===tone)}
export function validTone(value:unknown):value is AlarmTone{return BUILTIN_TONES.some(x=>x.id===value)||SAMPLE_TONES.some(x=>x.id===value)}
