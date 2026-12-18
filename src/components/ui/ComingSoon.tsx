interface Props {
  title: string
  icon: string
  children?: React.ReactNode
}

export function ComingSoon({ title, icon, children }: Props) {
  return (
    <div className="page">
      <div className="card coming-soon">
        <div className="cs-icon">{icon}</div>
        <h1>{title}</h1>
        <p className="muted">{children}</p>
        <span className="badge">In Arbeit</span>
      </div>
    </div>
  )
}
