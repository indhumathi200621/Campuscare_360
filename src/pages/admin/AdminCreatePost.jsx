import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, RotateCcw, Square, Upload } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, fallbackImage, getApiError, imageUrl } from '../../services/api';

const initialForm = {
  itemName: '',
  category: 'Electronics',
  postType: 'LOST',
  description: '',
  location: '',
  itemDate: '',
};

export default function AdminCreatePost() {
  const { id } = useParams();
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const cameraRequestRef = useRef(0);
  const fileInputRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(Boolean(id));
  const [editLoadFailed, setEditLoadFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const stopTracks = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  useEffect(() => () => {
    cameraRequestRef.current += 1;
    stopTracks();
  }, []);

  useEffect(() => {
    if (!photoPreview.startsWith('blob:')) return undefined;
    return () => URL.revokeObjectURL(photoPreview);
  }, [photoPreview]);

  useEffect(() => {
    if (!cameraOpen || !streamRef.current || !videoRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    videoRef.current.play().catch(() => setError('Could not start the camera preview.'));
  }, [cameraOpen, photoPreview]);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      setForm(initialForm);
      setPhotoFile(null);
      setPhotoPreview('');
      return;
    }
    let active = true;
    setLoading(true);
    api.get(`/posts/${id}`)
      .then(({ data }) => {
        if (!active) return;
        const post = data.post;
        setForm({
          itemName: post.itemName,
          category: post.category,
          postType: post.postType,
          description: post.description,
          location: post.location,
          itemDate: post.itemDate,
        });
        setPhotoPreview(imageUrl(post.imageUrl));
        setPhotoFile(null);
      })
      .catch((requestError) => {
        if (active) {
          setError(getApiError(requestError, 'Could not load this post.'));
          setEditLoadFailed(true);
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);

  const openCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is not available in this browser or page. Upload an image instead.');
      return;
    }
    try {
      stopTracks();
      const requestId = ++cameraRequestRef.current;
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      if (requestId !== cameraRequestRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      setPhotoFile(null);
      setPhotoPreview('');
      setCameraOpen(true);
    } catch (cameraError) {
      setError(cameraError.name === 'NotAllowedError'
        ? 'Camera permission was denied. Allow camera access or upload an image.'
        : 'Could not access a camera. You can upload an image instead.');
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) {
      setError('Wait for the camera preview, then try capturing again.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) {
      setError('This browser could not capture a camera image.');
      return;
    }
    context.drawImage(video, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) {
        setError('Camera image capture failed. Please try again.');
        return;
      }
      setPhotoFile(new File([blob], `campuscare-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      setPhotoPreview(URL.createObjectURL(blob));
      setError('');
    }, 'image/jpeg', 0.9);
  };

  const closeCamera = () => {
    cameraRequestRef.current += 1;
    stopTracks();
    setCameraOpen(false);
  };

  const uploadImage = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    if (!['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type)) {
      setError('Choose a JPEG, PNG, WebP, or GIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    closeCamera();
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setError('');
  };

  const submit = async (status) => {
    if (!form.itemName.trim() || !form.description.trim() || !form.location.trim() || !form.itemDate || !form.category.trim() || (!photoFile && !photoPreview)) {
      setError('Complete all required fields and add an item photo.');
      return;
    }
    setError('');
    setSubmitting(true);
    const body = new FormData();
    Object.entries(form).forEach(([key, value]) => body.append(key, value.trim()));
    body.append('status', status);
    if (photoFile) body.append('image', photoFile);
    try {
      if (id) await api.put(`/posts/${id}`, body);
      else await api.post('/posts', body);
      closeCamera();
      setForm(initialForm);
      setPhotoFile(null);
      setPhotoPreview('');
      navigate('/admin/posts', {
        replace: true,
        state: { notice: id ? 'Post updated successfully.' : status === 'DRAFT' ? 'Draft saved successfully.' : 'Post published successfully.' },
      });
    } catch (requestError) {
      setError(getApiError(requestError, 'Could not save this post.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p className="card p-6 text-sm font-semibold text-slate-500">Loading post…</p>;
  if (id && editLoadFailed) return <div><p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p><button className="btn-secondary mt-4" onClick={() => navigate('/admin/posts')}>Back to posts</button></div>;

  return (
    <div>
      <p className="text-sm font-semibold text-primary">{id ? 'Edit post' : 'Create post'}</p>
      <h1 className="page-title mt-1">{id ? 'Edit Lost & Found Post' : 'Create New Post'}</h1>
      {error && <p role="alert" className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-600">{error}</p>}
      <div className="mt-7 grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="card p-5 sm:p-6">
          <div className="grid gap-5 sm:grid-cols-2">
            <div><label className="mb-2 block text-sm font-bold" htmlFor="item-name">Item Name *</label><input id="item-name" maxLength={160} className="field" value={form.itemName} onChange={(event) => setForm({ ...form, itemName: event.target.value })} placeholder="e.g. Black backpack" /></div>
            <div><label className="mb-2 block text-sm font-bold" htmlFor="category">Category *</label><select id="category" className="field" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}><option>Electronics</option><option>Documents</option><option>Accessories</option><option>Books</option><option>Clothing</option><option>Other</option></select></div>
            <div><label className="mb-2 block text-sm font-bold" htmlFor="post-type">Post Type *</label><select id="post-type" className="field" value={form.postType} onChange={(event) => setForm({ ...form, postType: event.target.value })}><option value="LOST">Lost</option><option value="FOUND">Found</option></select></div>
            <div><label className="mb-2 block text-sm font-bold" htmlFor="item-date">Date *</label><input id="item-date" type="date" className="field" value={form.itemDate} onChange={(event) => setForm({ ...form, itemDate: event.target.value })} /></div>
            <div className="sm:col-span-2"><label className="mb-2 block text-sm font-bold" htmlFor="location">Location *</label><input id="location" maxLength={200} className="field" value={form.location} onChange={(event) => setForm({ ...form, location: event.target.value })} placeholder="Building or area" /></div>
            <div className="sm:col-span-2"><label className="mb-2 block text-sm font-bold" htmlFor="description">Description *</label><textarea id="description" maxLength={4000} className="field min-h-32 resize-none" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Add identifying details..." /></div>
          </div>
        </div>
        <div className="card h-fit p-5">
          <h2 className="font-bold">Item Photo *</h2>
          <div className="mt-4 overflow-hidden rounded-xl border border-slate-100 bg-slate-50">
            {cameraOpen && !photoPreview
              ? <video ref={videoRef} autoPlay playsInline muted className="aspect-[4/3] w-full object-cover" />
              : photoPreview
                ? <img src={photoPreview} alt="Selected item preview" onError={(event) => { event.currentTarget.src = fallbackImage; }} className="aspect-[4/3] w-full object-cover" />
                : <div className="grid aspect-[4/3] place-items-center text-slate-300"><ImagePlus size={44} /></div>}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {!cameraOpen
              ? <button type="button" className="btn-secondary flex-1 px-3 text-sm" onClick={openCamera}><Camera size={17} /> Open Camera</button>
              : <>
                  {photoPreview
                    ? <button type="button" className="btn-secondary flex-1 px-3 text-sm" onClick={() => { setPhotoPreview(''); setPhotoFile(null); }}><RotateCcw size={17} /> Retake</button>
                    : <button type="button" className="btn-primary flex-1 px-3 text-sm" onClick={capturePhoto}><Camera size={17} /> Capture Photo</button>}
                  <button type="button" className="rounded-xl border border-slate-200 px-3 text-slate-500" onClick={closeCamera} aria-label="Stop camera"><Square size={17} /></button>
                </>}
          </div>
          <button type="button" className="btn-secondary mt-3 w-full px-3 text-sm" onClick={() => fileInputRef.current?.click()}><Upload size={17} /> Upload Image</button>
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={uploadImage} />
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" disabled={submitting} className="rounded-xl border border-slate-200 px-3 py-3 text-sm font-bold disabled:opacity-60" onClick={() => submit('DRAFT')}>{submitting ? 'Saving…' : 'Save Draft'}</button>
            <button type="button" disabled={submitting} className="btn-primary px-3 disabled:opacity-60" onClick={() => submit('PUBLISHED')}>{submitting ? 'Publishing…' : 'Publish Post'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
