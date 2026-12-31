import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { ArrowRight, PackageCheck, MapPin, ShieldCheck, Clock3, Menu, X, Truck, FileText, ShoppingBag, Package, CarFront, UserRound, ChevronRight, LogOut, ClipboardList, RefreshCw, Megaphone, Save, Sparkles, CreditCard, Building2, Smartphone } from 'lucide-react'
import { getSupabaseClient } from './lib/supabase'

const supabase = getSupabaseClient()

const services = [
  { icon: FileText, title: 'Documentos', desc: 'Recolha e entrega segura de documentos.' },
  { icon: ShoppingBag, title: 'Compras em lojas', desc: 'Compramos e recolhemos em vários estabelecimentos.' },
  { icon: Package, title: 'Encomendas', desc: 'Recolha de encomendas e pequenas cargas.' },
  { icon: CarFront, title: 'Peças automóveis', desc: 'Transporte de peças pequenas.' },
]

const statusLabels: Record<string, string> = {
  submitted: 'Submetido',
  under_review: 'Em validação',
  approved: 'Aprovado',
  courier_assigned: 'Estafeta atribuído',
  collecting: 'Em recolha',
  delivering: 'Em entrega',
  completed: 'Concluído',
  rejected: 'Rejeitado',
  needs_information: 'A aguardar esclarecimentos',
}

const categories = [
  ['documents', 'Documentos'],
  ['shopping', 'Compras em lojas'],
  ['parcels', 'Encomendas'],
  ['products', 'Produtos'],
  ['auto_parts', 'Peças automóveis'],
  ['other', 'Outros'],
]

type Profile = { id: string; full_name: string; phone: string | null; role: 'customer' | 'admin' }
type Courier = { id: string; full_name: string; phone: string; active: boolean }
type Order = {
  id: string
  reference: string
  customer_name: string
  customer_phone: string
  category: string
  description: string
  pickup_address: string
  destination_address: string
  observations: string | null
  status: string
  price: number | null
  created_at: string
  courier_id?: string | null
  internal_notes?: string | null
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [showLogin, setShowLogin] = useState(false)
  const [showRequest, setShowRequest] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [orders, setOrders] = useState<Order[]>([])
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authName, setAuthName] = useState('')
  const [authPhone, setAuthPhone] = useState('')
  const [request, setRequest] = useState({ customer_name: '', customer_phone: '', category: 'documents', description: '', pickup_address: '', destination_address: '', observations: '' })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [promoPrice, setPromoPrice] = useState(200)
  const [promoPriceInput, setPromoPriceInput] = useState('200')
  const [savingPromoPrice, setSavingPromoPrice] = useState(false)
  const [orderPriceInputs, setOrderPriceInputs] = useState<Record<string, string>>({})
  const [couriers, setCouriers] = useState<Courier[]>([])
  const [courierInputs, setCourierInputs] = useState<Record<string, string>>({})
  const [internalNoteInputs, setInternalNoteInputs] = useState<Record<string, string>>({})

  const isConfigured = Boolean(supabase)
  const isAdmin = profile?.role === 'admin'
  const formattedPromoPrice = promoPrice.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  async function loadProfile(userId: string) {
    if (!supabase) return
    const { data, error } = await supabase.from('profiles').select('id,full_name,phone,role').eq('id', userId).maybeSingle()
    if (error) { setError(error.message); return }
    setProfile(data as Profile | null)
  }

  async function loadOrders(userId: string, admin: boolean) {
    if (!supabase) return
    let query = supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(100)
    if (!admin) query = query.eq('customer_id', userId)
    const { data, error } = await query
    if (error) { setError(error.message); return }
    setOrders((data || []) as Order[])
    setOrderPriceInputs(Object.fromEntries((data || []).map((order: any) => [order.id, order.price == null ? '' : String(order.price)])))
    setCourierInputs(Object.fromEntries((data || []).map((order: any) => [order.id, order.courier_id || ''])))
    setInternalNoteInputs(Object.fromEntries((data || []).map((order: any) => [order.id, order.internal_notes || ''])))
  }

  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return
      setSession(data.session)
      if (data.session) await loadProfile(data.session.user.id)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (!nextSession) { setProfile(null); setOrders([]) }
    })
    return () => { alive = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    if (session && profile) {
      void loadOrders(session.user.id, profile.role === 'admin')
      if (profile.role === 'admin' && supabase) {
        supabase.from('couriers').select('id,full_name,phone,active').order('full_name').then(({ data, error }) => {
          if (error) setError('Não foi possível carregar os estafetas: ' + error.message)
          else setCouriers((data || []) as Courier[])
        })
      }
    }
  }, [session, profile])

  useEffect(() => {
    if (profile && showRequest) setRequest(v => ({ ...v, customer_name: profile.full_name || '', customer_phone: profile.phone || '' }))
  }, [profile, showRequest])

  useEffect(() => {
    if (!supabase) return
    supabase.from('site_settings').select('promo_price').eq('id', 1).maybeSingle().then(({ data }) => {
      if (data?.promo_price != null) {
        setPromoPrice(Number(data.promo_price))
        setPromoPriceInput(String(data.promo_price))
      }
    })
  }, [])

  async function savePromoPrice() {
    if (!supabase || !isAdmin) return
    const nextPrice = Number(promoPriceInput.replace(',', '.'))
    if (!Number.isFinite(nextPrice) || nextPrice < 0) {
      setError('Introduza um valor válido para a publicidade.')
      return
    }
    setSavingPromoPrice(true); setError(''); setMessage('')
    const { error } = await supabase.from('site_settings').update({ promo_price: nextPrice }).eq('id', 1)
    if (error) setError('Não foi possível guardar o preço: ' + error.message)
    else {
      setPromoPrice(nextPrice)
      setPromoPriceInput(String(nextPrice))
      setMessage('Preço do espaço publicitário actualizado com sucesso.')
    }
    setSavingPromoPrice(false)
  }

  const formattedOrders = useMemo(() => orders, [orders])

  async function handleAuth(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setError(''); setMessage('')
    try {
      if (authMode === 'register') {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
          options: { data: { full_name: authName, phone: authPhone } },
        })
        if (error) throw error
        if (data.session) {
          await loadProfile(data.session.user.id)
          setMessage('Conta criada com sucesso. Já podes utilizar a ALKAN EXPRESS.')
        } else {
          setMessage('Registo recebido. Confirma o teu endereço de email através da mensagem enviada pelo Supabase para ativar a conta.')
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email: authEmail, password: authPassword })
        if (error) throw error
        await loadProfile(data.user.id)
        setMessage('Sessão iniciada com sucesso.')
        setAuthPassword('')
        setShowLogin(false)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível autenticar.')
    } finally { setBusy(false) }
  }

  async function handleSignOut() {
    if (!supabase) return
    await supabase.auth.signOut()
    setProfile(null); setOrders([]); setMessage('Sessão terminada.')
  }

  async function handleRequest(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !session) { setError('Inicia sessão para submeter um pedido.'); return }
    setBusy(true); setError(''); setMessage('')
    try {
      const { data, error } = await supabase.from('orders').insert({
        customer_id: session.user.id,
        customer_name: request.customer_name,
        customer_phone: request.customer_phone,
        category: request.category,
        description: request.description,
        pickup_address: request.pickup_address,
        destination_address: request.destination_address,
        observations: request.observations || null,
      }).select('reference').single()
      if (error) throw error
      setMessage('Pedido submetido com sucesso. Referência: ' + data.reference)
      setShowRequest(false)
      setRequest(v => ({ ...v, description: '', pickup_address: '', destination_address: '', observations: '' }))
      await loadOrders(session.user.id, isAdmin)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não foi possível submeter o pedido.')
    } finally { setBusy(false) }
  }

  async function saveOrderPrice(orderId: string) {
    if (!supabase || !isAdmin) return
    const raw = orderPriceInputs[orderId] ?? ''
    const nextPrice = Number(raw.trim().replace(/\\s/g, '').replace(',', '.'))
    if (!raw.trim() || !Number.isFinite(nextPrice) || nextPrice < 0) {
      setError('Introduza um preço válido para o pedido.')
      return
    }
    setBusy(true); setError(''); setMessage('')
    const { error } = await supabase.from('orders').update({ price: nextPrice }).eq('id', orderId)
    if (error) setError('Não foi possível guardar o preço: ' + error.message)
    else {
      setMessage('Preço do pedido actualizado com sucesso.')
      if (session) await loadOrders(session.user.id, true)
    }
    setBusy(false)
  }

  async function assignCourier(orderId: string) {
    if (!supabase || !isAdmin) return
    const courierId = courierInputs[orderId] || null
    setBusy(true); setError(''); setMessage('')
    const { error } = await supabase.from('orders').update({ courier_id: courierId, status: courierId ? 'courier_assigned' : 'approved' }).eq('id', orderId)
    if (error) setError('Não foi possível atribuir o estafeta: ' + error.message)
    else { setMessage(courierId ? 'Estafeta atribuído com sucesso.' : 'A atribuição do estafeta foi removida.'); if (session) await loadOrders(session.user.id, true) }
    setBusy(false)
  }

  async function saveInternalNote(orderId: string) {
    if (!supabase || !isAdmin) return
    setBusy(true); setError(''); setMessage('')
    const { error } = await supabase.from('orders').update({ internal_notes: internalNoteInputs[orderId] || null }).eq('id', orderId)
    if (error) setError('Não foi possível guardar a nota interna: ' + error.message)
    else setMessage('Nota interna guardada. Esta informação não é apresentada ao cliente.')
    setBusy(false)
  }

  async function changeOrderStatus(orderId: string, status: string) {
    if (!supabase) return
    setBusy(true); setError('')
    const { error } = await supabase.from('orders').update({ status }).eq('id', orderId)
    if (error) setError(error.message)
    else if (session) await loadOrders(session.user.id, true)
    setBusy(false)
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand brand-featured" href="#"><span className="brand-mark"><PackageCheck size={25}/></span><span><strong>ALKAN <b>EXPRESS</b></strong><small>RECOLHAS & ENTREGAS</small></span></a>
      <nav className={menuOpen ? 'nav nav-open' : 'nav'}>
        <a href="#servicos" onClick={() => setMenuOpen(false)}>Serviços</a>
        <a href="#como-funciona" onClick={() => setMenuOpen(false)}>Como funciona</a>
        <a className="support-nav-link" href="#apoio-programador" onClick={() => setMenuOpen(false)}>Apoio</a>
        {session ? <button className="nav-login" onClick={handleSignOut}><LogOut size={16}/> Sair</button> : <button className="nav-login" onClick={() => {setAuthMode('login');setShowLogin(true);setMenuOpen(false)}}><UserRound size={16}/> Entrar</button>}
        <button className="btn btn-primary nav-cta" onClick={() => {setShowRequest(true);setMenuOpen(false)}}>Solicitar entrega <ArrowRight size={16}/></button>
      </nav>
      <button className="menu-toggle" aria-label="Abrir menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X/> : <Menu/>}</button>
    </header>

    <main>
      {message && <div className="global-message" role="status">{message}<button onClick={() => setMessage('')} aria-label="Fechar"><X size={15}/></button></div>}
      {error && <div className="global-error" role="alert">{error}<button onClick={() => setError('')} aria-label="Fechar"><X size={15}/></button></div>}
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

      <section className="advertising-section" aria-label="Espaço publicitário">
        <div className="ad-copy">
          <span className="ad-kicker"><Megaphone size={15}/> ESPAÇO PUBLICITÁRIO</span>
          <h2>A sua marca.<br/><em>Em destaque.</em></h2>
          <p>Chegue a novos clientes enquanto eles procuram serviços de recolha e entrega.</p>
          <div className="ad-price"><small>VALOR PROMOCIONAL</small><strong>{formattedPromoPrice} <span>Kz</span></strong><small>Por espaço publicitário</small></div>
        </div>
        <div className="ad-visual">
          <div className="ad-orbit orbit-one"></div><div className="ad-orbit orbit-two"></div>
          <div className="ad-promo-card"><Sparkles size={25}/><b>ANUNCIE<br/>AQUI</b><span>Visibilidade para o seu negócio</span></div>
          <span className="ad-tag">ALKAN EXPRESS</span>
        </div>
        {isAdmin && <div className="ad-admin-control"><label htmlFor="promo-price">Preço do anúncio (Kz)</label><div><input id="promo-price" type="number" min="0" step="0.01" value={promoPriceInput} onChange={e => setPromoPriceInput(e.target.value)}/><button className="btn btn-ad-save" onClick={savePromoPrice} disabled={savingPromoPrice}><Save size={15}/>{savingPromoPrice ? 'A guardar…' : 'Guardar preço'}</button></div><small>Este valor é apresentado publicamente na área do cliente.</small></div>}
      </section>

      <section className="service-section" id="servicos">
        <div className="section-heading"><div><div className="eyebrow">O QUE FAZEMOS</div><h2>Um serviço para cada necessidade.</h2></div><p>Conte connosco para tratar das suas recolhas e entregas com atenção e responsabilidade.</p></div>
        <div className="service-grid">{services.map((s) => <article className="service-card" key={s.title}><div className="service-icon"><s.icon size={23}/></div><h3>{s.title}</h3><p>{s.desc}</p><button onClick={() => setShowRequest(true)}>Solicitar serviço <ArrowRight size={15}/></button></article>)}</div>
      </section>

      <section className="how-section" id="como-funciona"><div className="how-intro"><div className="eyebrow">PROCESSO SIMPLES</div><h2>Três passos.<br/><em>Sem complicações.</em></h2><p>O pedido só avança depois da validação da nossa equipa. Mantém o controlo desde o primeiro momento.</p><button className="btn btn-primary" onClick={() => setShowRequest(true)}>Começar agora <ArrowRight size={17}/></button></div><div className="steps"><div className="step"><span>01</span><div><h3>Faça o seu pedido</h3><p>Indique o que pretende, os locais e os detalhes necessários.</p></div></div><div className="step"><span>02</span><div><h3>A equipa valida</h3><p>A administração analisa o pedido e confirma o serviço e o preço.</p></div></div><div className="step"><span>03</span><div><h3>Acompanhe a entrega</h3><p>Consulte o estado do pedido até à sua conclusão.</p></div></div></div></section>

      {session && <section className="account-section">
        <div className="account-heading"><div><div className="eyebrow">{isAdmin ? 'PAINEL DE ADMINISTRAÇÃO' : 'ÁREA DO CLIENTE'}</div><h2>{isAdmin ? 'Gestão de pedidos' : 'Os meus pedidos'}</h2><p>Bem-vindo{profile?.full_name ? ', ' + profile.full_name : ''}.</p></div><button className="refresh-btn" onClick={() => profile && loadOrders(session.user.id, isAdmin)}><RefreshCw size={15}/> Atualizar</button></div>
        {!isConfigured && <p>Configuração do serviço indisponível.</p>}
        {formattedOrders.length === 0 ? <div className="empty-orders"><ClipboardList size={30}/><b>Ainda não existem pedidos.</b><span>Quando submeter um pedido, ele aparecerá aqui.</span></div> :
          <div className="orders-list">{formattedOrders.map(order => <article className="order-card" key={order.id}>
            <div className="order-card-top"><b>{order.reference}</b><span className={'status-pill status-' + order.status}>{statusLabels[order.status] || order.status}</span></div>
            {isAdmin && <p className="order-customer">{order.customer_name} · {order.customer_phone}</p>}
            <p>{order.description}</p><div className="order-route"><span><MapPin size={14}/> {order.pickup_address}</span><ArrowRight size={14}/><span><MapPin size={14}/> {order.destination_address}</span></div>
            <div className="order-meta"><span>{new Date(order.created_at).toLocaleString('pt-PT')}</span><span>{order.price == null ? 'Preço por confirmar' : order.price.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Kz'}</span></div>
            {isAdmin && <div className="admin-actions">
              <label htmlFor={'status-' + order.id}>Estado do pedido</label>
              <select id={'status-' + order.id} value={order.status} disabled={busy} onChange={e => changeOrderStatus(order.id, e.target.value)}>{Object.entries(statusLabels).map(([value,label]) => <option value={value} key={value}>{label}</option>)}</select>
              <label htmlFor={'price-' + order.id}>Definir preço (Kz)</label>
              <div className="order-price-editor">
                <input id={'price-' + order.id} type="number" min="0" step="0.01" placeholder="Ex.: 1500,00" value={orderPriceInputs[order.id] ?? ''} disabled={busy} onChange={e => setOrderPriceInputs(v => ({ ...v, [order.id]: e.target.value }))}/>
                <button type="button" className="btn btn-ad-save" disabled={busy} onClick={() => saveOrderPrice(order.id)}><Save size={15}/> Guardar preço</button>
              </div>
              <label htmlFor={'courier-' + order.id}>Atribuir estafeta</label>
              <div className="order-price-editor">
                <select id={'courier-' + order.id} value={courierInputs[order.id] ?? ''} disabled={busy} onChange={e => setCourierInputs(v => ({ ...v, [order.id]: e.target.value }))}>
                  <option value="">Sem estafeta atribuído</option>
                  {couriers.filter(courier => courier.active).map(courier => <option value={courier.id} key={courier.id}>{courier.full_name} · {courier.phone}</option>)}
                </select>
                <button type="button" className="btn btn-ad-save" disabled={busy} onClick={() => assignCourier(order.id)}><Truck size={15}/> Atribuir</button>
              </div>
              <label htmlFor={'note-' + order.id}>Nota interna (só administração)</label>
              <textarea id={'note-' + order.id} rows={2} value={internalNoteInputs[order.id] ?? ''} disabled={busy} onChange={e => setInternalNoteInputs(v => ({ ...v, [order.id]: e.target.value }))} placeholder="Observações internas sobre este pedido…"/>
              <button type="button" className="btn btn-ad-save" disabled={busy} onClick={() => saveInternalNote(order.id)}><Save size={15}/> Guardar nota interna</button>
            </div>}
          </article>)}</div>}
      </section>}

      <details className="support-disclosure" id="apoio-programador">
        <summary><CreditCard size={15}/> Apoio ao programador</summary>
        <section className="support-section">
        <div className="section-heading support-heading"><div><div className="eyebrow">APOIE O PROJECTO</div><h2>Apoio ao programador</h2></div><p>Se desejar apoiar a continuidade e evolução da ALKAN EXPRESS, pode utilizar um dos meios abaixo.</p></div>
        <div className="payment-grid">
          <article className="payment-card"><div className="payment-icon"><Building2 size={25}/></div><h3>Transferência bancária</h3><p>Pagamento por IBAN</p><strong>0040 0000 49657907101 50</strong><small>Banco BAI · Confirme os dados do beneficiário antes da transferência.</small></article>
          <article className="payment-card"><div className="payment-icon"><Smartphone size={25}/></div><h3>Multicaixa Express</h3><p>Transferência por número</p><strong>948 057 770</strong><small>Confirme o destinatário antes de concluir a transferência.</small></article>
          <article className="payment-card"><div className="payment-icon"><CreditCard size={25}/></div><h3>PayPay África</h3><p>Pagamento digital</p><strong>948 057 770</strong><small>Utilize o mesmo número do Multicaixa Express.</small></article>
        </div>
        <p className="payment-note">Nota: estas opções destinam-se ao apoio voluntário ao desenvolvimento da plataforma, não ao pagamento de pedidos de recolha e entrega.</p>
        </section>
      </details>
    </main>
    <footer><a className="brand footer-brand" href="#"><span className="brand-mark"><PackageCheck size={20}/></span><span>ALKAN <b>EXPRESS</b><small>RECOLHAS & ENTREGAS</small></span></a><span>© {new Date().getFullYear()} ALKAN EXPRESS. Todos os direitos reservados.</span><span>Serviço com validação administrativa.</span><span className="developer-credit">Desenvolvido por <b>Alberto Sambamba Kanjonjo!</b></span></footer>

    {(showLogin || showRequest) && <div className="modal-backdrop" onClick={() => {setShowLogin(false);setShowRequest(false);setError('')}}><div className="modal modal-wide" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => {setShowLogin(false);setShowRequest(false)}}><X size={20}/></button><div className="modal-symbol"><PackageCheck/></div><div className="eyebrow">ALKAN EXPRESS</div>
      {showLogin ? <>
        <h2>{authMode === 'login' ? 'Aceda à sua conta' : 'Criar conta de cliente'}</h2>
        <form className="app-form" onSubmit={handleAuth}>
          {authMode === 'register' && <><label>Nome completo<input required value={authName} onChange={e => setAuthName(e.target.value)} placeholder="O seu nome"/></label><label>Telefone<input required value={authPhone} onChange={e => setAuthPhone(e.target.value)} placeholder="+244 9xx xxx xxx"/></label></>}
          <label>Email<input type="email" required value={authEmail} onChange={e => setAuthEmail(e.target.value)} placeholder="nome@email.com"/></label>
          <label>Palavra-passe<input type="password" minLength={6} required value={authPassword} onChange={e => setAuthPassword(e.target.value)} placeholder="Mínimo 6 caracteres"/></label>
          <button className="btn btn-primary btn-full" disabled={busy}>{busy ? 'A processar…' : authMode === 'login' ? 'Entrar' : 'Criar conta'}</button>
        </form>
        <button className="switch-auth" onClick={() => {setAuthMode(authMode === 'login' ? 'register' : 'login');setError('');setMessage('')}}>{authMode === 'login' ? 'Ainda não tens conta? Criar conta' : 'Já tens conta? Entrar'}</button>
        {error && <p className="inline-error" role="alert">{error}</p>}
        {message && <p className="inline-success">{message}</p>}
      </> : <>
        <h2>Preparar um pedido</h2>
        {!session ? <div className="notice"><ShieldCheck size={18}/> Para submeter e acompanhar pedidos, primeiro inicia sessão ou cria uma conta de cliente.<button className="btn btn-primary btn-full" onClick={() => {setShowRequest(false);setAuthMode('login');setShowLogin(true)}}>Entrar ou criar conta</button></div> :
          <form className="app-form" onSubmit={handleRequest}>
            <label>Nome completo<input required value={request.customer_name} onChange={e => setRequest({...request, customer_name:e.target.value})}/></label>
            <label>Telefone<input required value={request.customer_phone} onChange={e => setRequest({...request, customer_phone:e.target.value})}/></label>
            <label>Categoria<select value={request.category} onChange={e => setRequest({...request, category:e.target.value})}>{categories.map(([v,l]) => <option value={v} key={v}>{l}</option>)}</select></label>
            <label>Descrição do pedido<textarea required rows={3} value={request.description} onChange={e => setRequest({...request, description:e.target.value})} placeholder="Descreva o que pretende…"/></label>
            <label>Local de recolha<input required value={request.pickup_address} onChange={e => setRequest({...request, pickup_address:e.target.value})} placeholder="Endereço ou ponto de referência"/></label>
            <label>Local de entrega<input required value={request.destination_address} onChange={e => setRequest({...request, destination_address:e.target.value})} placeholder="Endereço ou ponto de referência"/></label>
            <label>Observações (opcional)<textarea rows={2} value={request.observations} onChange={e => setRequest({...request, observations:e.target.value})}/></label>
            <div className="notice"><ShieldCheck size={18}/> O pedido será submetido para validação. Nenhum serviço é aprovado automaticamente.</div>
            <button className="btn btn-primary btn-full" disabled={busy}>{busy ? 'A submeter…' : 'Submeter pedido'}</button>
          </form>}
      </>}
    </div></div>}
  </div>
}
