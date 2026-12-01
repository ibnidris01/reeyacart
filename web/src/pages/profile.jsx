import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import './profile.css';

export default function profile() {
  const { user, updateProfile } = useAuth();

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    address: user?.address || '',
  });
  const [coords, setCoords] = useState({
    latitude: user?.latitude ?? null,
    longitude: user?.longitude ?? null,
  });

  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const update = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const useMyLocation = () => {
    setGeoError('');
    if (!navigator.geolocation) {
      setGeoError('Your browser does not support location access.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('Location permission denied. Enable it in your browser settings.');
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGeoError('Location unavailable. Try again.');
        } else if (err.code === err.TIMEOUT) {
          setGeoError('Location request timed out. Try again.');
        } else {
          setGeoError('Could not get location.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const clearLocation = () => {
    setCoords({ latitude: null, longitude: null });
    setGeoError('');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSavedMsg('');
    setSaving(true);
    try {
      await updateProfile({
        name: form.name,
        phone: form.phone,
        address: form.address,
        latitude: coords.latitude,
        longitude: coords.longitude,
      });
      setSavedMsg('Profile updated.');
      setTimeout(() => setSavedMsg(''), 2500);
    } catch (err) {
      setError(err.response?.data?.error || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const hasLocation = coords.latitude != null && coords.longitude != null;

  return (
    <div className="page-wrap profile-page">
      <h1>My profile</h1>
      <p className="sub">Keep your contact details and delivery location up to date.</p>

      <form onSubmit={onSubmit} className="profile-form">
        {error && <div className="alert">{error}</div>}
        {savedMsg && <div className="alert success">{savedMsg}</div>}

        <section className="card-section">
          <h2>Account</h2>
          <div className="field">
            <label>Email</label>
            <input value={user?.email || ''} disabled />
            <p className="hint">Email can't be changed.</p>
          </div>

          <div className="field">
            <label>Full name</label>
            <input value={form.name} onChange={update('name')} required />
          </div>

          <div className="field">
            <label>Phone</label>
            <input
              type="tel"
              value={form.phone}
              onChange={update('phone')}
              placeholder="080 1234 5678"
            />
            <p className="hint">Used by the rider to reach you.</p>
          </div>
        </section>

        <section className="card-section">
          <h2>Delivery</h2>

          <div className="field">
            <label>Delivery address</label>
            <textarea
              rows={3}
              value={form.address}
              onChange={update('address')}
              placeholder="Flat 3, 12 Broad Street, Lagos Island, Lagos"
            />
            <p className="hint">
              Street, building, apartment number, and any landmark.
            </p>
          </div>

          <div className="field">
            <label>Current location</label>
            <div className="loc-row">
              <button
                type="button"
                className="btn-secondary"
                onClick={useMyLocation}
                disabled={locating}
              >
                {locating ? 'Getting location…' : '📍 Use my current location'}
              </button>
              {hasLocation && (
                <button type="button" className="btn-ghost" onClick={clearLocation}>
                  Clear
                </button>
              )}
            </div>

            {hasLocation && (
              <div className="loc-info">
                <strong>✓ Location set</strong>
                <span>
                  {coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}
                </span>
                <a
                  href={`https://www.google.com/maps?q=${coords.latitude},${coords.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  View on map →
                </a>
              </div>
            )}

            {geoError && <p className="error-text">{geoError}</p>}

            <p className="hint">
              We use this to make sure the rider finds you quickly. You can still
              type an address without it.
            </p>
          </div>
        </section>

        <div className="actions">
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}