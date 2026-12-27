import { useEffect, useRef, useState } from 'react'
import { Camera, Check, Image as ImageIcon, RotateCcw, X } from 'lucide-react'

type CameraCaptureProps = {
  onCancel: () => void
  onPickImage: () => void
  onUseNativeCapture: () => void
  onUsePhoto: (file: File) => void
  stream: MediaStream | null
  opening: boolean
  error: string
}

export class CameraUnavailableError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CameraUnavailableError'
  }
}

export async function requestCameraStream(): Promise<MediaStream> {
  if (!window.isSecureContext) {
    throw new CameraUnavailableError('Live camera access requires HTTPS or localhost. You can still use the device camera picker or choose a picture.')
  }
  const mediaDevices = navigator.mediaDevices
  const getUserMedia = mediaDevices?.getUserMedia
  if (!getUserMedia) {
    throw new CameraUnavailableError('Live camera access is not supported in this browser. Use the device camera picker or choose a picture.')
  }
  const mobileLayout = window.matchMedia('(max-width: 760px)').matches
  return getUserMedia.call(mediaDevices, {
    audio: false,
    video: {
      facingMode: { ideal: mobileLayout ? 'environment' : 'user' },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
  })
}

export function cameraErrorMessage(error: unknown): string {
  if (error instanceof CameraUnavailableError) return error.message
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
    return 'Camera permission was denied or blocked. Allow camera access in your browser settings, or choose a picture instead.'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera was found on this device. Choose a picture instead.'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'The camera is unavailable or already in use by another app. Close that app or choose a picture instead.'
  }
  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return 'This camera cannot use the requested settings. Try the device camera picker or choose a picture.'
  }
  return `Unable to start the camera${error instanceof Error && error.message ? `: ${error.message}` : '.'}`
}

export default function CameraCapture({ onCancel, onPickImage, onUseNativeCapture, onUsePhoto, stream, opening, error }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const previewUrlRef = useRef<string | null>(null)
  const [capturedPhoto, setCapturedPhoto] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [captureError, setCaptureError] = useState('')
  const [videoReady, setVideoReady] = useState(false)

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream
      void videoRef.current.play().then(() => setVideoReady(true)).catch(() => {
        setCaptureError('The camera opened, but its preview could not start. Choose a picture or try the device camera picker.')
      })
    } else if (!stream) {
      setVideoReady(false)
    }
  }, [previewUrl, stream])

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [onCancel])

  useEffect(() => () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
  }, [])

  function capturePhoto() {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCaptureError('The camera preview is not ready yet. Wait a moment and try again.')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) {
      setCaptureError('Unable to capture an image from this camera. Please try again or choose a picture.')
      return
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(blob => {
      if (!blob) {
        setCaptureError('The camera did not produce an image. Please try again.')
        return
      }
      const file = new File([blob], `oni-labs-photo-${Date.now()}.jpg`, { type: 'image/jpeg' })
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
      const nextPreviewUrl = URL.createObjectURL(file)
      previewUrlRef.current = nextPreviewUrl
      setCapturedPhoto(file)
      setPreviewUrl(nextPreviewUrl)
      setCaptureError('')
    }, 'image/jpeg', 0.92)
  }

  function retakePhoto() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = null
    setPreviewUrl(null)
    setCapturedPhoto(null)
    setCaptureError('')
    setVideoReady(false)
  }

  const displayedError = captureError || error

  return <div className="camera-backdrop" onMouseDown={event => {
    if (event.target === event.currentTarget) onCancel()
  }}>
    <section className="camera-dialog" role="dialog" aria-modal="true" aria-labelledby="camera-dialog-title">
      <header className="camera-dialog-header">
        <div><Camera size={19}/><h2 id="camera-dialog-title">Take a picture</h2></div>
        <button type="button" className="icon-action" onClick={onCancel} aria-label="Cancel camera"><X size={18}/></button>
      </header>
      <div className="camera-viewport">
        {previewUrl
          ? <img src={previewUrl} alt="Captured photo preview"/>
          : <video ref={videoRef} autoPlay playsInline muted onCanPlay={() => setVideoReady(true)} aria-label="Live camera preview"/>}
        {opening && <p className="camera-status" role="status">Requesting camera access…</p>}
      </div>
      {displayedError && <p className="camera-error" role="alert">{displayedError}</p>}
      <div className="camera-actions">
        {capturedPhoto
          ? <>
              <button type="button" className="button button-outline" onClick={retakePhoto}><RotateCcw size={16}/> Retake</button>
              <button type="button" className="button button-ghost" onClick={onCancel}>Cancel</button>
              <button type="button" className="button button-primary" onClick={() => onUsePhoto(capturedPhoto)}><Check size={16}/> Use Photo</button>
            </>
          : <>
              {stream && <button type="button" className="button button-primary" onClick={capturePhoto} disabled={!videoReady}><Camera size={16}/> Capture Photo</button>}
              <button type="button" className="button button-ghost" onClick={onCancel}>Cancel</button>
            </>}
      </div>
      {displayedError && <div className="camera-fallback-actions">
        <button type="button" className="button button-outline" onClick={onUseNativeCapture}><Camera size={15}/> Try device camera picker</button>
        <button type="button" className="button button-ghost" onClick={onPickImage}><ImageIcon size={15}/> Choose from gallery</button>
      </div>}
      <p className="camera-privacy-note">Your camera is only used while this preview is open. Photos are not sent until you choose Use Photo and send the message.</p>
    </section>
  </div>
}
