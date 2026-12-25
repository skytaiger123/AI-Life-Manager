import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Info, Construction } from 'lucide-react'
export function PageHeader({title,description,children}:{title:string;description:string;children?:ReactNode}){
  return <div className="page-header"><div><h1>{title}</h1><p className="muted">{description}</p></div>{children}</div>
}
export function Card({title,children,className=''}:{title?:string;children:ReactNode;className?:string}){
  return <section className={'panel '+className}>{title&&<h2>{title}</h2>}{children}</section>
}
export function StageNotice({children}:{children:ReactNode}){
  return <div className="stage-notice"><Info size={18} aria-hidden="true"/><span>{children}</span></div>
}
export function PendingFeature({title,description,stage}:{title:string;description:string;stage:string}){
  return <div className="pending"><Construction size={28} aria-hidden="true"/><h2>{title}</h2><p>{description}</p><span className="tag">{stage}</span></div>
}
export function ActionLink({to,children}:{to:string;children:ReactNode}){
  return <Link to={to} className="action-link">{children}<ArrowUpRight size={16} aria-hidden="true"/></Link>
}
export function MetricCard({title,note}:{title:string;note:string}){
  return <Card className="metric"><span>{title}</span><strong>—</strong><small>{note}</small></Card>
}
