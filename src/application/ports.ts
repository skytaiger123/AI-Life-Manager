import type {CalendarEvent, Task, Category, Id} from '../domain/models'
/** Port contracts. Do not bind to a fake storage implementation. */
export interface Repository<T> { get(id:Id):Promise<T|null>; list():Promise<readonly T[]>; put(value:T, expectedRevision?:number):Promise<void>; remove(id:Id, expectedRevision:number):Promise<void> }
export interface RepositoryPorts {events:Repository<CalendarEvent>;tasks:Repository<Task>;categories:Repository<Category>}
export interface AssistantPort { parse(input:string,context:{timeZone:string;requestNow:string}):Promise<unknown> }
