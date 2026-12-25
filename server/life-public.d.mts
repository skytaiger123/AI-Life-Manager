import type {IncomingMessage,ServerResponse} from 'node:http'
export function createPublicLife(options?:{origin?:string}):(req:IncomingMessage,res:ServerResponse)=>Promise<void>
