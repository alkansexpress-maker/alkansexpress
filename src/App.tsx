import { useState } from 'react'
import { ArrowRight, PackageCheck, MapPin, ShieldCheck, Clock3, Menu, X, Truck, FileText, ShoppingBag, Package, CarFront, MessageCircle, UserRound, ChevronRight } from 'lucide-react'

const services = [
  { icon: FileText, title: 'Documentos', desc: 'Recolha e entrega segura de documentos.' },
  { icon: ShoppingBag, title: 'Compras em lojas', desc: 'Compramos e recolhemos em vários estabelecimentos.' },
  { icon: Package, title: 'Encomendas', desc: 'Recolha de encomendas e pequenas cargas.' },
  { icon: CarFront, title: 'Peças automóveis', desc: 'Transporte de peças pequenas.' },
]

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [mode, setMode] = useState<'cliente' | 'admin'>('cliente')
  const [showLogin, setShowLogin] = useState(false)
  const [showRequest, setShowRequest] = useState(false)

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark"><PackageCheck size={23}/></span><span>ALKAN <b>EXPRESS</b><small>RECOLHAS & ENTREGAS</small></span></a>
      <nav className={menuOpen ? 'nav nav-open' : 'nav'}>
        <a href="#servicos" onClick={() => setMenuOpen(false)}>Serviços</a>
        <a href="#como-funciona" onClick={() => setMenuOpen(false)}>Como funciona</a>
        <button className="nav-login" onClick={() => {setShowLogin(true);setMenuOpen(false)}}><UserRound size={16}/> Entrar</button>
        <button className="btn btn-primary nav-cta" onClick={() => {setShowRequest(true);setMenuOpen(false)}}>Solicitar entrega <ArrowRight size={16}/></button>
      </nav>
      <button className="menu-toggle" aria-label="Abrir menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>
    </header>

    <main>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span/> SERVIÇO DE RECOLHA E ENTREGA</div>
          <h1>O que precisa de enviar, <em>nós entregamos.</em></h1>
          <p className="hero-lead">Recolhemos por si. Entregamos com cuidado. Acompanhe cada etapa do seu pedido num só lugar.</p>
          <div className="hero-actions"><button className="btn btn-primary btn-large" onClick={() => setShowRequest(true)}>Fazer um pedido <ArrowRight size={18}/></button><a className="text-link" href="#como-funciona">Saiba como funciona <ChevronRight size={17}/></a></div>
          <div className="trust-row"><span><ShieldCheck size={17}/> Pedidos validados</span><span><Clock3 size={17}/> Acompanhamento</span></div>
        </div>
        <div className="hero-art">
          <div className="art-glow"/>
          <div className="route-line"><span/><span/><span/></div>
          <div className="delivery-card"><div className="delivery-icon"><Truck size={31}/></div><div><b>Entrega em movimento</b><small>O seu pedido, acompanhado.</small></div><span className="live-dot"/></div>
          <div className="pin pin-one"><MapPin size={21}/></div><div className="pin pin-two"><PackageCheck size={21}/></div>
          <div className="art-caption"><b>Da recolha à entrega.</b><span>Simples, seguro e organizado.</span></div>
        </div>
      </section>

      <section className="service-section" id="servicos">
        <div className="section-heading"><div><div className="eyebrow">O QUE FAZEMOS</div><h2>Um serviço para cada necessidade.</h2></div><p>Conte connosco para tratar das suas recolhas e entregas com atenção e responsabilidade.</p></div>
        <div className="service-grid">{services.map((s) => <article className="service-card" key={s.title}><div className="service-icon"><s.icon size={23}/></div><h3>{s.title}</h3><p>{s.desc}</p><button onClick={() => setShowRequest(true)}>Solicitar serviço <ArrowRight size={15}/></button></article>)}</div>
      </section>

      <section className="how-section" id="como-funciona"><div className="how-intro"><div className="eyebrow">PROCESSO SIMPLES</div><h2>Três passos.<br/><em>Sem complicações.</em></h2><p>O pedido só avança depois da validação da nossa equipa. Mantém o controlo desde o primeiro momento.</p><button className="btn btn-primary" onClick={() => setShowRequest(true)}>Começar agora <ArrowRight size={17}/></button></div><div className="steps"><div className="step"><span>01</span><div><h3>Faça o seu pedido</h3><p>Indique o que pretende, os locais e os detalhes necessários.</p></div></div><div className="step"><span>02</span><div><h3>A equipa valida</h3><p>A administração analisa o pedido e confirma o serviço e o preço.</p></div></div><div className="step"><span>03</span><div><h3>Acompanhe a entrega</h3><p>Consulte o estado do pedido até à sua conclusão.</p></div></div></div></section>
    </main>
    <footer><a className="brand footer-brand" href="#"><span className="brand-mark"><PackageCheck size={20}/></span><span>ALKAN <b>EXPRESS</b><small>RECOLHAS & ENTREGAS</small></span></a><span>© {new Date().getFullYear()} ALKAN EXPRESS. Todos os direitos reservados.</span><span>Serviço com validação administrativa.</span></footer>

    {(showLogin || showRequest) && <div className="modal-backdrop" onClick={() => {setShowLogin(false);setShowRequest(false)}}><div className="modal" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => {setShowLogin(false);setShowRequest(false)}}><X size={20}/></button><div className="modal-symbol"><PackageCheck/></div><div className="eyebrow">ALKAN EXPRESS</div><h2>{showLogin ? 'Aceda à sua conta' : 'Vamos preparar o seu pedido'}</h2><p>{showLogin ? 'A autenticação será disponibilizada após a ligação segura à plataforma.' : 'O formulário de pedido será ativado com a conta e base de dados Supabase.'}</p><div className="notice"><ShieldCheck size={18}/> {showLogin ? 'Os seus pedidos serão privados e acessíveis apenas à sua conta.' : 'Todos os pedidos aguardam validação da administração.'}</div><button className="btn btn-primary btn-full" onClick={() => {setShowLogin(false);setShowRequest(false)}}>Entendi</button></div></div>}
  </div>
}
