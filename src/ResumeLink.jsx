import {Download} from 'lucide-react'
import {assetUrl} from './assetUrl.js'
import './ResumeLink.css'

export const RESUME_FILENAME='Pradeep-Rajan-Resume.pdf'
export default function ResumeLink({variant='compact',open=false,children}){
 return <a
  className={`resume-link resume-link--${variant}`}
  href={assetUrl(`resume/${RESUME_FILENAME}`)}
  download={open?undefined:RESUME_FILENAME}
  target={open?'_blank':undefined}
  rel={open?'noopener noreferrer':undefined}
  aria-label={open?'Open Pradeep Rajan resume (PDF, new tab)':undefined}
 >
  <Download size={16} strokeWidth={1.6} aria-hidden="true"/>
  <span>{children||'Download Resume'}</span>
 </a>
}
