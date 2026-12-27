import { FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight, ArrowUpRight, BriefcaseBusiness, Check, ChevronDown, Code2,
  Cpu, ExternalLink, Github, Globe2, LayoutDashboard, LogOut, Mail,
  Menu, MessageCircle, Monitor, Send, ShieldCheck, Sparkles, X, Gamepad2,
  Smartphone, Database, Cloud, LockKeyhole, UserRound, Settings, FolderKanban,
  Camera, Paperclip, Image as ImageIcon
} from 'lucide-react'
import { apiUrl, isSupabaseConfigured, supabase } from './lib/supabase'
import { completeEmailVerification, parseEmailVerificationCallback, type VerificationFailureState } from './lib/emailVerification'
import CameraCapture, { cameraErrorMessage, requestCameraStream } from './CameraCapture'

type Profile = { id: string; display_name: string | null; role: 'visitor' | 'admin' }
type VisitorProfile = { id: string; display_name: string | null; email: string | null }
type Conversation = {
  id: string
  user_id: string
  status: string
  updated_at: string
  visitor?: VisitorProfile | VisitorProfile[] | null
}
type Message = {
  id: string
  conversation_id: string
  sender_id: string
  body: string
  created_at: string
  attachment_path?: string | null
  attachment_name?: string | null
  attachment_type?: string | null
  attachment_size?: number | null
}
type Page = 'home' | 'about' | 'work' | 'services' | 'contact' | 'auth' | 'chat' | 'admin' | 'account' | 'privacy' | 'terms'
const projects = [
  { title: 'LagosTaxi', category: 'GAME DEVELOPMENT', status: 'Published web game', description: 'An interactive Lagos-inspired driving experience with missions, city exploration and vehicle gameplay.', image: '/assets/projects/lagostaxi-gameplay.webp', href: 'https://lagostaxi.netlify.app', linkLabel: 'Play the game', tags: ['Godot', 'Game development', 'Web'] },
  { title: 'RDM — Remote Device Management', category: 'SOFTWARE PLATFORM', status: 'In development', description: 'A device management and phone-financing platform focused on secure enrollment, account workflows and transparent device administration.', image: '/assets/projects/rdm-dashboard-reference.webp', href: '', linkLabel: 'Case study', tags: ['Backend systems', 'Device management', 'Security'] },
  { title: 'CITY OF CRIME', category: 'GAME DEVELOPMENT', status: 'In development', description: 'An open-world city game project exploring player movement, vehicles, missions and an expanding urban environment.', image: '/assets/projects/city-of-crime-gameplay.webp', href: '', linkLabel: 'In development', tags: ['Godot', '3D gameplay', 'World building'] },
  { title: 'REAL_FOOTBALL', category: 'GAME DEVELOPMENT', status: 'In development', description: 'A football game project being developed with Unity, focused on players, ball interaction and match systems.', image: '', href: '', linkLabel: 'In development', tags: ['Unity 6', 'C#', 'Game systems'] },
  { title: 'IMEL QR Pro', category: 'SOFTWARE APPLICATION', status: 'Published application', description: 'IMEL QR Pro is a QR code generation application designed to help users create QR codes quickly and conveniently.', image: '/assets/projects/imel-qr-pro.png', href: 'https://oni20837-cmyk.github.io/olayemi8278/', linkLabel: 'Open Application', tags: ['QR code generation', 'Web application'] },
  { title: "Liz's Treats", category: 'ONLINE BUSINESS APPLICATION', status: 'Public link pending', description: "LIZ'S TREATS – Online Cake & Confectionery Application\n\nLIZ'S TREATS is a modern online confectionery application where customers can explore delicious cakes, snacks and small chops, order online, book cakes for birthdays, weddings and special occasions, customize cake messages, select quantities and sizes, add products to cart, make payments and track orders.\n\nThe application features a beautiful purple-and-gold interface, product search, customer accounts, favourites, special offers, delivery and pickup options, WhatsApp ordering and instant order confirmation.\n\nThe business owner has a secure admin dashboard to upload cake pictures, add products, update prices, receive orders, approve bookings, manage customers and monitor sales.\n\nContact: +234 907 766 9677", image: '/assets/projects/lizs-treat.png', href: '', linkLabel: 'Public application link pending', tags: ['Online cake ordering', 'Advance booking', 'Shopping cart', 'Secure checkout', 'Customer accounts', 'Order tracking', 'WhatsApp ordering', 'Admin dashboard', 'Mobile and desktop support'] },
]
const skills = [
  ['Frontend development', 'React, TypeScript, HTML, CSS'],
  ['Backend systems', 'Node.js, Express, APIs, PostgreSQL'],
  ['Game development', 'Godot, Unity, gameplay systems'],
  ['Data and infrastructure', 'PostgreSQL, Supabase, Git, Cloudflare'],
]
const services = [
  { icon: Code2, title: 'Software engineering', copy: 'Custom software designed for reliability, performance and scalability.' },
  { icon: Database, title: 'Backend development', copy: 'APIs, databases, authentication systems and backend architecture.' },
  { icon: Monitor, title: 'Web application development', copy: 'Modern, responsive and functional web applications.' },
  { icon: Smartphone, title: 'Mobile application development', copy: 'Digital applications built for mobile platforms and everyday use.' },
  { icon: Gamepad2, title: 'Game development', copy: 'Interactive games and immersive digital experiences.' },
  { icon: Cpu, title: 'Digital product development', copy: 'Transforming ideas into functional, maintainable software products.' },
]
const SHOW_SEASONAL_BANNER = true
const MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const FILE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
  txt: 'text/plain',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
}
function AttachmentView({ m, url }: { m: Message; url?: string }) {
  if (!m.attachment_path) return null
  const isImage = m.attachment_type?.startsWith('image/')
  return <div className="message-attachment">
    {isImage && url
      ? <a href={url} target="_blank" rel="noreferrer"><img src={url} alt={m.attachment_name || 'Chat attachment'}/></a>
      : <a href={url || '#'} target={url ? '_blank' : undefined} rel="noreferrer" aria-disabled={!url}>
          <Paperclip size={16}/><span>{m.attachment_name || 'Attachment'}</span>
        </a>}
  </div>
}
function conversationVisitorName(conversation: Conversation | null | undefined): string {
  if (!conversation) return 'Select a conversation'
  const visitor = Array.isArray(conversation.visitor)
    ? conversation.visitor.find(profile => profile.id === conversation.user_id)
    : conversation.visitor?.id === conversation.user_id ? conversation.visitor : null
  if (!visitor) return 'Visitor'
  return visitor.display_name?.trim() || visitor.email?.trim() || 'Visitor'
}
function isMissingProfileEmailColumn(error: { code?: string; message?: string }): boolean {
  return (error.code === '42703' || error.code === 'PGRST204') && /\bemail\b/i.test(error.message || '')
}
export default function App() {
  const initialEmailVerificationCallback = parseEmailVerificationCallback(window.location.search, window.location.hash).isCallback
  const [page, setPage] = useState<Page>(initialEmailVerificationCallback ? 'auth' : 'home')
  const [session, setSession] = useState<any>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [authMode, setAuthMode] = useState<'signup'|'login'>('signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [messageText, setMessageText] = useState('')
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [conversationsLoading, setConversationsLoading] = useState(false)
  const [conversationsError, setConversationsError] = useState('')
  const [conversationsWarning, setConversationsWarning] = useState('')
  const [activeConversation, setActiveConversationState] = useState<string|null>(null)
  const [contactName, setContactName] = useState('')
  const [contactEmail, setContactEmail] = useState('')
  const [contactMessage, setContactMessage] = useState('')
  const [resetMode, setResetMode] = useState(false)
  const [recoveryMode, setRecoveryMode] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [profileLoading, setProfileLoading] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [verificationState, setVerificationState] = useState<'idle' | 'loading' | 'success' | VerificationFailureState>(initialEmailVerificationCallback ? 'loading' : 'idle')
  const [attachment, setAttachment] = useState<File | null>(null)
  const [attachmentPreview, setAttachmentPreview] = useState<string | null>(null)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [attachmentUrlCache, setAttachmentUrlCache] = useState<Record<string, string>>({})
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraOpening, setCameraOpening] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadRequestRef = useRef<XMLHttpRequest | null>(null)
  const cameraRequestIdRef = useRef(0)
  const cameraStreamRef = useRef<MediaStream | null>(null)
  const activeConversationRef = useRef<string | null>(null)
  const messageLoadRequestIdRef = useRef(0)
  const verificationFlowRef = useRef(false)
  const verificationCallbackStartedRef = useRef(false)

  function setActiveConversation(id: string | null) {
    activeConversationRef.current = id
    messageLoadRequestIdRef.current += 1
    setActiveConversationState(id)
  }

  useEffect(() => {
    if (page !== 'chat' && page !== 'admin') {
      cameraRequestIdRef.current += 1
      cameraStreamRef.current?.getTracks().forEach(track => track.stop())
      cameraStreamRef.current = null
      setCameraStream(null)
      setCameraOpening(false)
      setCameraError('')
      setCameraOpen(false)
    }
  }, [page])
  useEffect(() => () => {
    cameraRequestIdRef.current += 1
    cameraStreamRef.current?.getTracks().forEach(track => track.stop())
  }, [])

  useEffect(() => {
    const callback = parseEmailVerificationCallback(window.location.search, window.location.hash)
    const authClient = supabase
    let cancelled = false
    if (callback.isCallback) {
      verificationFlowRef.current = true
      setPage('auth')
      if (!verificationCallbackStartedRef.current) {
        verificationCallbackStartedRef.current = true
        setVerificationState('loading')
        setNotice('')
        if (!authClient) {
          setVerificationState('error')
          setNotice('Email verification is unavailable because Supabase is not configured.')
          window.history.replaceState({}, document.title, window.location.pathname)
        } else {
          void (async () => {
            try {
              const result = await completeEmailVerification(authClient.auth, callback)
              if (result === 'success') {
                setSession(null)
                setProfile(null)
              } else if (result === 'error') {
                setNotice('We could not complete email verification. Please try again or request a new verification email.')
              }
              setVerificationState(result)
            } catch {
              setVerificationState('error')
              setNotice('Email verification could not be completed. Please try again or request a new verification email.')
            } finally {
              window.history.replaceState({}, document.title, window.location.pathname)
            }
          })()
        }
      }
    } else if (authClient) {
      void authClient.auth.getSession().then(({ data, error }) => {
        if (cancelled) return
        if (error) {
          setNotice(`Unable to restore your session: ${error.message}`)
          return
        }
        setSession(data.session)
      }).catch(error => {
        if (cancelled) return
        setNotice(`Unable to restore your session: ${error instanceof Error ? error.message : 'Unknown authentication error'}`)
      })
    }
    const listener = authClient?.auth.onAuthStateChange((event, next) => {
      setSession(next)
      if (event === 'PASSWORD_RECOVERY') {
        setRecoveryMode(true)
        setResetMode(false)
        setPage('auth')
        setNotice('Choose a new password for your account.')
      }
    })
    return () => {
      cancelled = true
      listener?.data.subscription.unsubscribe()
    }
  }, [])
  useEffect(() => {
    let cancelled = false
    const user = session?.user
    if (!supabase || !user || verificationFlowRef.current) {
      setProfile(null)
      setProfileLoading(false)
      setProfileError('')
      return
    }
    const client = supabase
    setProfile(null)
    setProfileLoading(true)
    setProfileError('')
    void (async () => {
      try {
        const { data, error } = await client.from('profiles').select('id,display_name,role').eq('id', user.id).single()
        if (cancelled) return
        if (error) {
          setProfileError(error.message)
          return
        }
        if (!data || data.id !== user.id) {
          setProfileError('The account profile does not match the signed-in user.')
          return
        }
        setProfile(data as Profile)
      } catch (error) {
        if (!cancelled) setProfileError(`Unable to load account access: ${error instanceof Error ? error.message : 'Unknown profile error'}`)
      } finally {
        if (!cancelled) setProfileLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [session])
  useEffect(() => {
    if (!session?.user || !profile || page !== 'auth' || verificationFlowRef.current) return
    setPage(profile.role === 'admin' ? 'admin' : 'chat')
  }, [session, profile, page])
  useEffect(() => {
    if (!supabase || !session?.user || !profile) return
    if (profile.role === 'admin') loadConversations()
    else ensureVisitorConversation()
  }, [session, profile])
  async function ensureVisitorConversation() {
    if (!supabase || !session?.user) return
    const { data, error } = await supabase.from('conversations').select('*').eq('user_id', session.user.id).maybeSingle()
    if (error) { setNotice(error.message); return }
    if (data) { setActiveConversation(data.id); await loadMessages(data.id) }
  }
  async function loadConversations() {
    if (!supabase) {
      setConversations([])
      setConversationsError('Supabase is not configured.')
      return
    }
    setConversationsLoading(true)
    setConversationsError('')
    setConversationsWarning('')
    try {
      const withEmail = await supabase.from('conversations')
        .select('id,user_id,status,updated_at,visitor:profiles!conversations_user_id_fkey(id,display_name,email)')
        .order('updated_at', { ascending: false })
      let data = withEmail.data as Conversation[] | null
      let error = withEmail.error
      let usedNameOnlyFallback = false
      if (error && isMissingProfileEmailColumn(error)) {
        const withoutEmail = await supabase.from('conversations')
          .select('id,user_id,status,updated_at,visitor:profiles!conversations_user_id_fkey(id,display_name)')
          .order('updated_at', { ascending: false })
        data = withoutEmail.data as Conversation[] | null
        error = withoutEmail.error
        usedNameOnlyFallback = !error
      }
      if (error) {
        setConversations([])
        setConversationsError(error.message)
        return
      }
      setConversations((data || []) as Conversation[])
      if (usedNameOnlyFallback) {
        setConversationsWarning('Email fallback is unavailable until the profile-email migration is applied; names will use display names or Visitor.')
      }
    } catch (error) {
      setConversations([])
      setConversationsError(error instanceof Error ? error.message : 'Unknown conversation query error')
    } finally {
      setConversationsLoading(false)
    }
  }
  async function loadMessages(id: string) {
    if (!supabase) return
    const requestId = ++messageLoadRequestIdRef.current
    const { data, error } = await supabase.from('messages').select('*').eq('conversation_id', id).order('created_at')
    if (requestId !== messageLoadRequestIdRef.current || activeConversationRef.current !== id) return
    if (error) setNotice(error.message); else setMessages((data || []) as Message[])
  }
  useEffect(() => {
    if (!supabase || !activeConversation) return
    loadMessages(activeConversation)
    const channel = supabase.channel(`messages-${activeConversation}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${activeConversation}` }, () => loadMessages(activeConversation))
      .subscribe()
    return () => { if (supabase) void supabase.removeChannel(channel) }
  }, [activeConversation])
  useEffect(() => {
    if (!supabase) return
    const client = supabase
    const paths = messages.map(m => m.attachment_path).filter((path): path is string => Boolean(path))
    let cancelled = false
    async function loadSignedUrls() {
      for (const path of paths) {
        if (attachmentUrlCache[path]) continue
        try {
          const { data, error } = await client.storage.from('private-chat-attachments').createSignedUrl(path, 3600)
          if (error) {
            setNotice(`Unable to open chat attachment: ${error.message}`)
            continue
          }
          if (!cancelled && data?.signedUrl) {
            setAttachmentUrlCache(current => ({ ...current, [path]: data.signedUrl }))
          }
        } catch (error) {
          setNotice(`Unable to open chat attachment: ${error instanceof Error ? error.message : 'Unknown storage error'}`)
        }
      }
    }
    void loadSignedUrls()
    return () => { cancelled = true }
  }, [messages, attachmentUrlCache])
  useEffect(() => () => {
    if (attachmentPreview) URL.revokeObjectURL(attachmentPreview)
  }, [attachmentPreview])
  async function authenticate(e: FormEvent) {
    e.preventDefault(); setNotice(''); setBusy(true)
    try {
      if (!supabase) { setNotice('Supabase setup is required. Follow the setup guide in documentation.'); return }
      if (recoveryMode) {
        if (newPassword.length < 8) {
          setNotice('Your new password must contain at least 8 characters.')
          return
        }
        if (newPassword !== confirmPassword) {
          setNotice('The passwords do not match.')
          return
        }
        const { error } = await supabase.auth.updateUser({ password: newPassword })
        if (error) {
          setNotice(error.message)
        } else {
          await supabase.auth.signOut()
          setRecoveryMode(false)
          setResetMode(false)
          setAuthMode('login')
          setNewPassword('')
          setConfirmPassword('')
          setNotice('Password updated successfully. You can now sign in.')
        }
      } else if (resetMode) {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` })
        setNotice(error ? error.message : 'If this email is registered, a password reset link will be sent.')
      } else if (authMode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: displayName },
            emailRedirectTo: `${window.location.origin}/?flow=email-verification`,
          },
        })
        setNotice(error ? error.message : 'Account created. Check your email for the verification link before signing in.')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        setNotice(error ? error.message : 'Signed in successfully.')
      }
    } finally { setBusy(false) }
  }
  function selectAttachment(file: File | undefined, imageOnly: boolean) {
    if (!file) return
    if (file.size > MAX_ATTACHMENT_SIZE) {
      setNotice('The selected file exceeds the 10 MB limit.')
      return
    }
    const extension = file.name.split('.').pop()?.toLowerCase() || ''
    const expectedType = FILE_TYPES[extension]
    if (!expectedType || file.type !== expectedType || (imageOnly && !IMAGE_TYPES.includes(file.type))) {
      setNotice(imageOnly
        ? 'Please select a matching JPG, JPEG, PNG or WebP image.'
        : 'This file type is not supported.')
      return
    }
    if (attachmentPreview) URL.revokeObjectURL(attachmentPreview)
    setAttachment(file)
    setAttachmentPreview(file.type.startsWith('image/') ? URL.createObjectURL(file) : null)
  }
  function cancelAttachment() {
    uploadRequestRef.current?.abort()
    uploadRequestRef.current = null
    setAttachment(null)
    setAttachmentPreview(null)
    setUploadProgress(null)
    if (cameraInputRef.current) cameraInputRef.current.value = ''
    if (galleryInputRef.current) galleryInputRef.current.value = ''
    if (fileInputRef.current) fileInputRef.current.value = ''
  }
  function closeCamera() {
    cameraRequestIdRef.current += 1
    cameraStreamRef.current?.getTracks().forEach(track => track.stop())
    cameraStreamRef.current = null
    setCameraStream(null)
    setCameraOpening(false)
    setCameraError('')
    setCameraOpen(false)
  }
  function switchAdminConversation(id: string) {
    if (id === activeConversation) {
      void loadMessages(id)
      return
    }
    closeCamera()
    setMessageText('')
    cancelAttachment()
    setNotice('')
    setMessages([])
    setActiveConversation(id)
  }
  async function openCamera() {
    const requestId = ++cameraRequestIdRef.current
    setCameraOpen(true)
    setCameraError('')
    setCameraStream(null)
    setCameraOpening(true)

    try {
      const stream = await requestCameraStream()
      if (requestId !== cameraRequestIdRef.current) {
        stream.getTracks().forEach(track => track.stop())
        return
      }
      cameraStreamRef.current = stream
      setCameraStream(stream)
      setCameraOpening(false)
    } catch (error) {
      if (requestId === cameraRequestIdRef.current) {
        setCameraError(cameraErrorMessage(error))
        setCameraOpening(false)
      }
    }
  }
  function useCapturedPhoto(file: File) {
    selectAttachment(file, true)
    closeCamera()
  }
  function openNativeCameraPicker() {
    closeCamera()
    cameraInputRef.current?.click()
  }
  function openGalleryPicker() {
    closeCamera()
    galleryInputRef.current?.click()
  }
  function uploadChatAttachment(conversationId: string, file: File, accessToken: string): Promise<string> {
    return new Promise((resolve, reject) => {
      if (!apiUrl) {
        reject(new Error('The upload API is not configured. Set VITE_API_URL for this environment.'))
        return
      }
      const request = new XMLHttpRequest()
      uploadRequestRef.current = request
      request.open('POST', `${apiUrl.replace(/\/$/, '')}/api/chat/attachments/${encodeURIComponent(conversationId)}`)
      request.setRequestHeader('Authorization', `Bearer ${accessToken}`)
      request.setRequestHeader('Content-Type', 'application/octet-stream')
      request.setRequestHeader('x-file-name', encodeURIComponent(file.name))
      request.setRequestHeader('x-file-type', file.type)
      request.upload.onprogress = event => {
        if (event.lengthComputable) setUploadProgress(Math.round((event.loaded / event.total) * 100))
      }
      request.onload = () => {
        uploadRequestRef.current = null
        if (request.status >= 200 && request.status < 300) {
          try {
            const response = JSON.parse(request.responseText) as { path?: string }
            if (!response.path) {
              reject(new Error('Upload API did not return the stored attachment path.'))
              return
            }
          setUploadProgress(100)
            resolve(response.path)
          } catch {
            reject(new Error('Upload API returned an invalid response.'))
          }
          return
        }
        let message = request.statusText || `Storage returned HTTP ${request.status}`
        try {
          const response = JSON.parse(request.responseText) as { message?: string; error?: string }
          message = response.message || response.error || message
        } catch {
          message = request.responseText || message
        }
        reject(new Error(message))
      }
      request.onerror = () => {
        uploadRequestRef.current = null
        reject(new Error('Network error while uploading the attachment.'))
      }
      request.onabort = () => {
        uploadRequestRef.current = null
        reject(new DOMException('Upload cancelled.', 'AbortError'))
      }
      request.send(file)
    })
  }
  async function sendMessage(e: FormEvent) {
    e.preventDefault()
    if (!supabase || !session?.user || !profile || (!messageText.trim() && !attachment)) return
    setBusy(true)
    try {
      let conversationId = activeConversation
      if (!conversationId && profile.role === 'visitor') {
        const { data, error } = await supabase.from('conversations').insert({ user_id: session.user.id }).select().single()
        if (error) { setNotice(error.message); return }
        conversationId = data.id; setActiveConversation(data.id)
      }
      if (!conversationId) return
      let attachmentPath: string | null = null
      if (attachment) {
        setUploadProgress(0)
        try {
          attachmentPath = await uploadChatAttachment(conversationId, attachment, session.access_token)
        } catch (error) {
          const canceled = error instanceof DOMException && error.name === 'AbortError'
          setNotice(canceled
            ? 'Attachment upload canceled.'
            : `Upload failed: ${error instanceof Error ? error.message : 'Unknown storage error'}`)
          return
        }
      }
      const { error } = await supabase.from('messages').insert({
        conversation_id: conversationId,
        sender_id: session.user.id,
        body: messageText.trim() || (attachment ? 'Attachment' : ''),
        attachment_path: attachmentPath,
        attachment_name: attachment?.name || null,
        attachment_type: attachment?.type || null,
        attachment_size: attachment?.size || null,
      })
      if (error) {
        if (attachmentPath) {
          const { error: cleanupError } = await supabase.storage.from('private-chat-attachments').remove([attachmentPath])
          setNotice(cleanupError
            ? `Message failed: ${error.message}. The uploaded file could not be removed: ${cleanupError.message}`
            : `Message failed: ${error.message}`)
        } else {
          setNotice(error.message)
        }
      }
      else {
        setMessageText('')
        cancelAttachment()
        await loadMessages(conversationId)
        if (profile.role === 'admin') await loadConversations()
      }
    } catch (error) {
      setNotice(`Unable to send message: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      uploadRequestRef.current = null
      setBusy(false)
      setUploadProgress(null)
    }
  }
  async function submitContact(e: FormEvent) {
    e.preventDefault()
    if (!supabase) { setNotice('Contact form is ready, but database setup is required before it can send.'); return }
    setBusy(true)
    const { error } = await supabase.from('contact_submissions').insert({ name: contactName, email: contactEmail, message: contactMessage })
    setBusy(false)
    if (error) setNotice(error.message)
    else { setNotice('Your message has been sent. Thank you.'); setContactName(''); setContactEmail(''); setContactMessage('') }
  }
  async function signOut() {
    if (supabase) await supabase.auth.signOut()
    setSession(null); setProfile(null); setMessages([]); setActiveConversation(null); setPage('home')
  }
  const selectedConversation = useMemo(() => conversations.find(c => c.id === activeConversation), [conversations, activeConversation])
  const navigate = (next: Page) => { setPage(next); setMobileOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const openWorkspace = () => navigate(profile?.role === 'admin' ? 'admin' : 'chat')
  const showSeasonalBanner = SHOW_SEASONAL_BANNER && page === 'home'
  const topLine = <div className="topline"><span>SOFTWARE ENGINEERING & DIGITAL TECHNOLOGY</span><span><span className="status-dot"/> Available for selected projects</span></div>
  return <div className="site-shell">
    {showSeasonalBanner && <section className="seasonal-banner" aria-label="Christmas and New Year greeting">
      <img src="/assets/brand/oni-labs-christmas-new-year.webp" alt="Season's Greetings from ONI LABS. Happy Xmas & Happy New Year."/>
    </section>}
    {!showSeasonalBanner && topLine}
    <header className="header">
      <button className="brand" onClick={() => navigate('home')} aria-label="ONI LABS home">
        <img className="brand-logo" src="/assets/brand/ONI_LABS_primary_logo.png" alt="ONI LABS"/>
      </button>
      <button className="mobile-toggle" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Toggle navigation">{mobileOpen ? <X/> : <Menu/>}</button>
      <nav className={mobileOpen ? 'nav open' : 'nav'}>
        {(['home','about','work','services','contact'] as Page[]).map(item => <button key={item} className={page===item?'nav-active':''} onClick={() => navigate(item)}>{item==='work'?'Projects':item[0].toUpperCase()+item.slice(1)}</button>)}
      </nav>
      <div className="header-actions">
        {session ? <><span className="signed-in">{profile?.display_name || session.user.email}</span><button className="button button-outline compact" onClick={openWorkspace}>Workspace <ArrowUpRight size={15}/></button><button className="icon-action" title="Sign out" onClick={signOut}><LogOut size={17}/></button></> :
          <button className="button button-primary compact" onClick={() => {setAuthMode('login');navigate('auth')}}>Client portal <ArrowUpRight size={15}/></button>}
      </div>
    </header>
    {showSeasonalBanner && topLine}

    {page==='home' && <main>
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span/> SOFTWARE ENGINEERING / DIGITAL TECHNOLOGY</div>
          <h1>Engineering useful<br/><span>digital experiences.</span></h1>
          <p className="lead">I'm Olayemi Oni, a software engineer and digital product developer building scalable backend systems, modern applications and interactive games.</p>
          <div className="hero-cta"><button className="button button-primary" onClick={() => navigate('work')}>Explore projects <ArrowRight size={17}/></button><button className="button button-ghost" onClick={() => navigate('contact')}>Get in touch <ArrowUpRight size={17}/></button></div>
          <div className="hero-proof"><span><ShieldCheck size={16}/> Thoughtful engineering</span><span><Globe2 size={16}/> Built for the web</span><span><Code2 size={16}/> Practical solutions</span></div>
        </div>
        <div className="hero-visual"><div className="portrait-frame"><img src="/assets/brand/olayemi-samuel-oni-portrait.webp" alt="Portrait of Olayemi Oni"/><div className="portrait-caption"><span className="caption-mark">OL</span><span><b>Olayemi Oni</b><small>Software Engineer & Digital Product Developer</small></span></div></div><div className="visual-note"><span className="note-line"/> <span>IDEAS INTO<br/>REAL PRODUCTS</span></div><div className="visual-index">01 / 04</div></div>
      </section>
      <section className="trust-strip"><span>FOCUS AREAS</span><b>WEB APPLICATIONS</b><i/><b>BACKEND SYSTEMS</b><i/><b>GAME DEVELOPMENT</b><i/><b>DIGITAL PRODUCTS</b></section>
      <section className="section section-work"><div className="section-head"><div><div className="eyebrow">SELECTED WORK</div><h2>Projects with a purpose.</h2><p>A look at the products and experiments taking shape.</p></div><button className="text-link" onClick={() => navigate('work')}>View all projects <ArrowUpRight size={16}/></button></div>
        <div className="project-grid">{projects.slice(0,3).map((p,i)=><article className="project-card" key={p.title}><div className="project-image">{p.image?<img src={p.image} alt={`${p.title} project preview`}/>:<div className="image-placeholder"><Gamepad2 size={35}/></div>}<span className="project-number">0{i+1}</span></div><div className="project-content"><div className="project-meta"><span>{p.category}</span><span className="project-status">{p.status}</span></div><h3>{p.title}</h3><p>{p.description}</p><button className="card-link" onClick={() => p.href ? window.open(p.href,'_blank','noopener,noreferrer') : navigate('work')}>{p.linkLabel} <ArrowUpRight size={15}/></button></div></article>)}</div>
      </section>
      <section className="statement"><div className="eyebrow">THE APPROACH</div><h2>Good technology should feel<br/><span>clear, useful and dependable.</span></h2><p>From early ideas to working products, I focus on solving real problems with thoughtful design and reliable engineering.</p><button className="button button-outline" onClick={() => navigate('about')}>More about me <ArrowRight size={16}/></button></section>
      <section className="section service-preview"><div className="section-head"><div><div className="eyebrow">CAPABILITIES</div><h2>What I work on.</h2></div><button className="text-link" onClick={() => navigate('services')}>Explore services <ArrowUpRight size={16}/></button></div><div className="service-grid">{services.map(({icon:Icon,title,copy})=><div className="service-card" key={title}><Icon size={23}/><h3>{title}</h3><p>{copy}</p></div>)}</div></section>
      <section className="contact-band"><div><div className="eyebrow">HAVE AN IDEA?</div><h2>Let's make something<br/>that matters.</h2></div><button className="button button-primary" onClick={() => navigate('contact')}>Get in touch <ArrowUpRight size={17}/></button></section>
    </main>}

    {page==='about' && <main className="inner-page"><div className="page-intro"><div className="eyebrow">ABOUT ONI LABS</div><h1>Building technology<br/><span>with purpose.</span></h1><p className="lead">ONI LABS is an independent software engineering and digital technology brand focused on building reliable systems, scalable applications and engaging interactive experiences.</p></div><div className="about-layout"><img src="/assets/brand/olayemi-samuel-oni-portrait.webp" alt="Olayemi Oni, software engineer and digital product developer"/><div><div className="eyebrow">OUR APPROACH</div><h2>Ideas into practical<br/>digital products.</h2><p>From backend architecture and web applications to mobile software and game development, the goal is simple: turn ideas into practical, well-engineered digital products.</p><p>I'm Olayemi Oni, a software engineer and digital product developer building scalable backend systems, modern applications and interactive games.</p><div className="about-facts"><span><b>01</b> Reliable systems</span><span><b>02</b> Scalable applications</span><span><b>03</b> Interactive experiences</span></div></div></div><section className="section"><div className="eyebrow">TOOLS & TECHNOLOGIES</div><h2>Skills in practice.</h2><div className="skill-grid">{skills.map(([name,detail])=><div className="skill-card" key={name}><Code2 size={19}/><h3>{name}</h3><p>{detail}</p></div>)}</div></section></main>}

    {page==='work' && <main className="inner-page"><div className="page-intro"><div className="eyebrow">PORTFOLIO</div><h1>Selected work &<br/><span>work in progress.</span></h1><p className="lead">A transparent look at published projects and ongoing builds. Project status is shown clearly.</p></div><div className="portfolio-grid">{projects.map((p,i)=><article className="portfolio-card" key={p.title}><div className="portfolio-image">{p.image?<img src={p.image} alt={`${p.title} screenshot`}/>:<div className="image-placeholder"><Gamepad2 size={42}/></div>}</div><div className="portfolio-body"><div className="project-meta"><span>{p.category}</span><span className="project-status">{p.status}</span></div><h2>{p.title}</h2><p>{p.description}</p><div className="tag-list">{p.tags.map(t=><span key={t}>{t}</span>)}</div>{p.href?<a className="card-link" href={p.href} target="_blank" rel="noreferrer">{p.linkLabel} <ExternalLink size={15}/></a>:<span className="muted-note">{p.linkLabel}</span>}</div></article>)}</div></main>}

    {page==='services' && <main className="inner-page"><div className="page-intro"><div className="eyebrow">SERVICES & CAPABILITIES</div><h1>Technology built<br/><span>around the problem.</span></h1><p className="lead">Practical development support for ideas, products and digital experiences.</p></div><div className="service-grid service-grid-large">{services.map(({icon:Icon,title,copy})=><article className="service-card" key={title}><Icon size={27}/><h2>{title}</h2><p>{copy}</p></article>)}</div><section className="statement compact-statement"><h2>Have a specific challenge?</h2><p>Share the idea, the goal and what you need help with. We can start with a private conversation.</p><button className="button button-primary" onClick={() => navigate(session?'chat':'auth')}>Start a conversation <MessageCircle size={16}/></button></section></main>}

    {page==='contact' && <main className="inner-page"><div className="page-intro"><div className="eyebrow">CONTACT</div><h1>Let's talk about<br/><span>what you're building.</span></h1><p className="lead">For project enquiries, collaboration or questions, send a message or use the direct contact links.</p></div><div className="contact-layout"><form className="contact-form" onSubmit={submitContact}><h2>Send a message</h2><label>Your name<input value={contactName} onChange={e=>setContactName(e.target.value)} required minLength={2}/></label><label>Email address<input type="email" value={contactEmail} onChange={e=>setContactEmail(e.target.value)} required/></label><label>How can I help?<textarea value={contactMessage} onChange={e=>setContactMessage(e.target.value)} required minLength={10} rows={5}/></label><button className="button button-primary" disabled={busy}>{busy?'Sendingâ€¦':'Send enquiry'} <Send size={16}/></button></form><div className="contact-details"><div className="eyebrow">DIRECT CONTACT</div><a href="mailto:oni20837@gmail.com"><Mail/> <span><small>EMAIL</small><b>oni20837@gmail.com</b></span><ArrowUpRight/></a><a href="https://wa.me/2347047820238" target="_blank" rel="noreferrer"><MessageCircle/><span><small>WHATSAPP</small><b>+234 704 782 0238</b></span><ArrowUpRight/></a><a href="https://github.com/oni20837-cmyk" target="_blank" rel="noreferrer"><Github/><span><small>GITHUB</small><b>oni20837-cmyk</b></span><ArrowUpRight/></a><p className="muted-note">Please avoid sending passwords, payment details or other sensitive information through the contact form.</p></div></div></main>}

    {page==='auth' && <main className="auth-page"><section className="auth-card"><div className="eyebrow">ONI LABS CLIENT PORTAL</div>{session?.user&&profileLoading&&<p role="status">Checking your account access…</p>}{session?.user&&profileError&&<p role="alert">Unable to confirm your account access: {profileError}</p>}{verificationState!=='idle'?<><h1>{verificationState==='loading'?'Verifying your email...':verificationState==='success'?'CONGRATULATIONS!':verificationState==='expired'?'Verification link expired':verificationState==='already-verified'?'Account already verified':verificationState==='invalid'?'Invalid verification link':'Verification failed'}</h1><p role={verificationState==='loading'||verificationState==='success'?'status':'alert'}>{verificationState==='loading'?'Please wait while Supabase verifies your account.':verificationState==='success'?'Your account has been verified successfully. You can now go back and log in to your account.':verificationState==='expired'?'This verification link has expired. Request a new verification email, then try again.':verificationState==='already-verified'?'This account has already been verified. You can go to login and sign in.':verificationState==='invalid'?'This verification link is invalid or has already been used. Check the link or request a new verification email.':notice||'We could not complete email verification. Please try again or request a new verification email.'}</p>{verificationState!=='loading'&&<button className="button button-primary full" onClick={()=>{setVerificationState('idle');verificationFlowRef.current=false;setAuthMode('login');setPage('auth');setNotice('')}}>GO TO LOGIN</button>}</>:<><h1>{resetMode?'Reset your password':authMode==='signup'?'Create your account':'Welcome back'}</h1><p>Sign in or create an account to start a private conversation with ONI LABS.</p><form onSubmit={authenticate}>{!resetMode&&authMode==='signup'&&<label>Your name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} required minLength={2} placeholder="Your name"/></label>}<label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></label>{!resetMode&&<label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required minLength={8} placeholder="At least 8 characters"/></label>}<button className="button button-primary full" disabled={busy||profileLoading}>{busy?'Please wait…':resetMode?'Send reset link':authMode==='signup'?'Create account':'Sign in'} <ArrowUpRight size={16}/></button></form><div className="auth-links">{!resetMode&&<button onClick={()=>setAuthMode(authMode==='signup'?'login':'signup')}>{authMode==='signup'?'Already registered? Sign in':'Need an account? Sign up'}</button>}<button onClick={()=>{setResetMode(!resetMode);setNotice('')}}>{resetMode?'Back to sign in':'Forgot password?'}</button><button onClick={()=>navigate('home')}>Return to website</button></div></>}</section></main>}

    {page==='chat' && <main className="inner-page workspace-page"><div className="page-intro small-intro"><div className="eyebrow">CLIENT SPACE</div><h1>Your private<br/><span>conversation.</span></h1></div><div className="chat-panel"><div className="chat-head"><div className="avatar">OL</div><div><strong>ONI LABS</strong><small>Private support conversation</small></div><span className="secure-label"><LockKeyhole size={14}/> Private</span></div><div className="message-list">{messages.length===0?<div className="empty-state"><MessageCircle size={28}/><strong>Your conversation starts here.</strong><span>Send a message and ONI LABS will reply in this private space.</span></div>:messages.map(m=><div key={m.id} className={`message ${m.sender_id===session?.user?.id?'mine':'theirs'}`}>{m.body&&m.body!=='Attachment'&&<p>{m.body}</p>}<AttachmentView m={m} url={m.attachment_path ? attachmentUrlCache[m.attachment_path] : undefined}/><small>{new Date(m.created_at).toLocaleString()}</small></div>)}</div>{attachment&&<div className="attachment-preview">{attachmentPreview?<img src={attachmentPreview} alt="Attachment preview"/>:<div className="attachment-file-icon"><Paperclip size={22}/></div>}<div><strong>{attachment.name}</strong><small>{Math.max(1, Math.ceil(attachment.size/1024))} KB</small></div><button type="button" className="icon-action" onClick={cancelAttachment} aria-label="Cancel attachment"><X size={16}/></button></div>}<form className="composer" onSubmit={sendMessage}>
      <input ref={cameraInputRef} className="hidden-file-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" capture="environment" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';selectAttachment(file,true)}} aria-label="Capture a picture"/>
      <input ref={galleryInputRef} className="hidden-file-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';selectAttachment(file,true)}} aria-label="Select a picture"/>
      <input ref={fileInputRef} className="hidden-file-input" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.docx,image/jpeg,image/png,image/webp,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';selectAttachment(file,false)}} aria-label="Select a file"/>
      <button type="button" className="icon-action attachment-action" onClick={openCamera} title="Open camera" aria-label="Camera" disabled={busy}><Camera size={18}/></button>
      <button type="button" className="icon-action attachment-action" onClick={()=>galleryInputRef.current?.click()} title="Choose picture from gallery" aria-label="Gallery" disabled={busy}><ImageIcon size={18}/></button>
      <button type="button" className="icon-action attachment-action" onClick={()=>fileInputRef.current?.click()} title="Choose a file" aria-label="Attach file" disabled={busy}><Paperclip size={18}/></button>
      <input value={messageText} onChange={e=>setMessageText(e.target.value)} placeholder="Write a messageâ€¦" maxLength={4000}/><button className="button button-primary" disabled={busy||(!messageText.trim()&&!attachment)} aria-label="Send message"><Send size={17}/></button></form>{uploadProgress!==null&&attachment&&<div className="upload-progress" role="status"><span>{uploadProgress<100?`Uploading attachment ${uploadProgress}%`:'Saving message…'}</span><progress value={uploadProgress} max="100" aria-label="Attachment upload progress"/></div>}<p className="attachment-help">Camera access needs permission and HTTPS or localhost. Gallery and file selection remain available if camera access is unavailable.</p></div></main>}

    {page==='admin' && profile?.role!=='admin' && <main className="inner-page admin-page"><div className="page-intro small-intro"><div className="eyebrow">ADMINISTRATION</div><h1>Workspace<br/><span>access.</span></h1><p className="lead" role={profile || profileError ? 'alert' : 'status'}>{profile ? 'This account does not have administrator access.' : profileError ? `Unable to confirm administrator access: ${profileError}` : 'Checking administrator access…'}</p></div></main>}

    {page==='admin' && profile?.role==='admin' && <main className="inner-page admin-page">
      <div className="page-intro small-intro"><div className="eyebrow">ADMINISTRATION</div><h1>Workspace<br/><span>overview.</span></h1><p className="lead">Manage visitor conversations and review incoming enquiries.</p></div>
      <div className="admin-stats"><div><MessageCircle/><b>{conversations.length}</b><span>Conversations</span></div><div><ShieldCheck/><b>Protected</b><span>Role-based access</span></div><div><Cloud/><b>Connected</b><span>Supabase service</span></div></div>
      <div className="admin-inbox">
        <aside><div className="inbox-heading"><h2>Conversations</h2><button className="text-link" onClick={loadConversations}>Refresh</button></div>
          {conversationsWarning&&<p className="muted-note" role="status">{conversationsWarning}</p>}
          {conversationsLoading
            ? <p className="muted-note" role="status">Loading conversations…</p>
            : conversationsError
              ? <p className="muted-note" role="alert">Unable to load conversations: {conversationsError}</p>
              : conversations.length
                ? conversations.map(c=><button key={c.id} className={activeConversation===c.id?'conversation selected':'conversation'} onClick={()=>switchAdminConversation(c.id)}>
            <b>{conversationVisitorName(c)}</b><small>{new Date(c.updated_at).toLocaleString()}</small><span>{c.status}</span>
          </button>)
                : <p className="muted-note" role="status">No conversations yet.</p>}
        </aside>
        <section className="admin-chat">
          <div className="chat-head"><div className="avatar">OL</div><div><strong>{conversationVisitorName(selectedConversation)}</strong><small>One-to-one private support</small></div></div>
          <div className="message-list">{messages.map(m=><div key={m.id} className={`message ${m.sender_id===session?.user?.id?'mine':'theirs'}`}>{m.body&&m.body!=='Attachment'&&<p>{m.body}</p>}<AttachmentView m={m} url={m.attachment_path ? attachmentUrlCache[m.attachment_path] : undefined}/><small>{new Date(m.created_at).toLocaleString()}</small></div>)}</div>
          {attachment&&<div className="attachment-preview">{attachmentPreview?<img src={attachmentPreview} alt="Attachment preview"/>:<div className="attachment-file-icon"><Paperclip size={22}/></div>}<div><strong>{attachment.name}</strong><small>{Math.max(1, Math.ceil(attachment.size/1024))} KB</small></div><button type="button" className="icon-action" onClick={cancelAttachment} aria-label="Cancel attachment"><X size={16}/></button></div>}
          <form className="composer" onSubmit={sendMessage}>
      <input ref={cameraInputRef} className="hidden-file-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" capture="environment" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';selectAttachment(file,true)}} aria-label="Capture a picture"/>
      <input ref={galleryInputRef} className="hidden-file-input" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';selectAttachment(file,true)}} aria-label="Select a picture"/>
      <input ref={fileInputRef} className="hidden-file-input" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.txt,.docx,image/jpeg,image/png,image/webp,application/pdf,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e=>{const file=e.currentTarget.files?.[0];e.currentTarget.value='';selectAttachment(file,false)}} aria-label="Select a file"/>
      <button type="button" className="icon-action attachment-action" onClick={openCamera} title="Open camera" aria-label="Camera" disabled={busy}><Camera size={18}/></button>
      <button type="button" className="icon-action attachment-action" onClick={()=>galleryInputRef.current?.click()} title="Choose picture from gallery" aria-label="Gallery" disabled={busy}><ImageIcon size={18}/></button>
      <button type="button" className="icon-action attachment-action" onClick={()=>fileInputRef.current?.click()} title="Choose a file" aria-label="Attach file" disabled={busy}><Paperclip size={18}/></button>
      <input value={messageText} onChange={e=>setMessageText(e.target.value)} placeholder="Reply to visitorâ€¦" maxLength={4000} disabled={!activeConversation}/><button className="button button-primary" disabled={busy||!activeConversation||(!messageText.trim()&&!attachment)}><Send size={16}/></button></form>
          {uploadProgress!==null&&attachment&&<div className="upload-progress" role="status"><span>{uploadProgress<100?`Uploading attachment ${uploadProgress}%`:'Saving message…'}</span><progress value={uploadProgress} max="100" aria-label="Attachment upload progress"/></div>}
          <p className="attachment-help">Camera access needs permission and HTTPS or localhost. Gallery and file selection remain available if camera access is unavailable.</p>
        </section>
      </div>
    </main>}

    {page==='account' && <main className="inner-page"><div className="page-intro"><div className="eyebrow">YOUR ACCOUNT</div><h1>Account<br/><span>settings.</span></h1></div><div className="account-card"><UserRound/><h2>{profile?.display_name||'Your account'}</h2><p>{session?.user?.email}</p><button className="button button-outline" onClick={openWorkspace}>Open workspace</button><button className="button button-ghost" onClick={signOut}>Sign out <LogOut size={15}/></button></div></main>}

    {(page==='privacy'||page==='terms') && <main className="inner-page legal-page"><div className="page-intro"><div className="eyebrow">ONI LABS</div><h1>{page==='privacy'?'Privacy policy':'Terms of use'}.</h1><p className="lead">Last updated: December 2026. This starter text must be reviewed for your actual operating requirements before launch.</p></div>{page==='privacy'?<><h2>Information collected</h2><p>Account details you submit, messages and attachments you send through the private support area, and contact enquiries may be stored to provide the service.</p><h2>How information is used</h2><p>Information is used to respond to enquiries, operate accounts, protect the service and maintain communication records.</p><h2>Data access and security</h2><p>Visitors can access their own account and conversation. Authorized administrators can access conversations and attachments to provide support. Appropriate technical and organizational safeguards should be maintained.</p><h2>Your choices</h2><p>Contact ONI LABS to request help with account or personal information. Do not submit passwords or payment credentials in messages.</p></>:<><h2>Use of the website</h2><p>Use the website lawfully and do not attempt to access another visitor's account, messages or restricted administration features.</p><h2>Project information</h2><p>Portfolio projects may be prototypes or works in progress. Their status is described as accurately as possible and may change over time.</p><h2>Availability</h2><p>Online services may be updated, interrupted or changed. No service-level guarantee is made by this portfolio website.</p><h2>Contact</h2><p>For questions about these terms, email oni20837@gmail.com.</p></>}</main>}

    {cameraOpen && (page==='chat' || page==='admin') && <CameraCapture
      onCancel={closeCamera}
      onPickImage={openGalleryPicker}
      onUseNativeCapture={openNativeCameraPicker}
      onUsePhoto={useCapturedPhoto}
      stream={cameraStream}
      opening={cameraOpening}
      error={cameraError}
    />}
    <footer className="footer"><div className="footer-main"><button className="brand footer-brand" onClick={()=>navigate('home')} aria-label="ONI LABS home"><img className="brand-logo" src="/assets/brand/ONI_LABS_primary_logo.png" alt="ONI LABS"/></button><p>Software. Systems. Experiences.<br/>Engineering useful digital products.</p><div className="footer-links"><button onClick={()=>navigate('about')}>About</button><button onClick={()=>navigate('work')}>Projects</button><button onClick={()=>navigate('contact')}>Contact</button><button onClick={()=>navigate('privacy')}>Privacy</button><button onClick={()=>navigate('terms')}>Terms</button></div></div><div className="footer-bottom"><span>(c) {new Date().getFullYear()} ONI LABS. All rights reserved.</span><span>Software engineering / digital technology</span></div></footer>
    {notice&&<button className="toast" onClick={()=>setNotice('')}>{notice}<X size={15}/></button>}
    {!isSupabaseConfigured&&<div className="setup-banner"><LockKeyhole size={14}/> Accounts, chat and contact submission need Supabase configuration. See <b>documentation/SETUP_GUIDE.md</b>.</div>}
  </div>
}
