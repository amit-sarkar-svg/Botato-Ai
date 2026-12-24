import { FiBox } from 'react-icons/fi'

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark">
        <FiBox />
      </span>
      Botato<span className="ai">AI</span>
    </div>
  )
}
export function Orbit() {
  return (
    <div className="orbit" aria-hidden="true">
      <div className="ring r1" />
      <div className="ring r2" />
      <div className="ring r3" />
      <span className="nucleus">
        <FiBox />
      </span>
      <i />
      <i />
      <i />
    </div>
  )
}
