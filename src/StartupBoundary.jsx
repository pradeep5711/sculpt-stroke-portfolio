import {Component} from 'react'
import {assetUrl} from './assetUrl.js'
export default class StartupBoundary extends Component{
 state={failed:false}
 static getDerivedStateFromError(){return {failed:true}}
 componentDidCatch(error){console.error('Portfolio startup failed',error)}
 render(){return this.state.failed?<main className="startup-shell"><a href={assetUrl('/')}>PR.</a><h1>Pradeep Rajan</h1><p>3D Artist & Digital Sculptor</p><p>The portfolio could not start. Please reload to try again.</p><button onClick={()=>location.reload()}>Reload portfolio</button></main>:this.props.children}
}
