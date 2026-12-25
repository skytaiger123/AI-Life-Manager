import {Component,type ReactNode} from 'react'
export class ErrorBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 render(){return this.state.failed?<main className="content"><section className="panel"><h1>App 暫時無法顯示</h1><p>已儲存的資料不會因這個畫面而被清除。重新載入可能遺失未儲存表單。</p><div className="row"><button className="primary" onClick={()=>location.reload()}>重新載入</button><a className="action-link" href="/settings/data">開啟資料檢查與備份</a></div></section></main>:this.props.children}
}
