import React, { useMemo, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMapComponent,
  AdvancedMarker,
  Pin,
} from '@vis.gl/react-google-maps';
import {
  ExternalLink,
  MapPin,
  Navigation,
  Compass,
  CheckCircle2,
  Copy,
} from 'lucide-react';
import type { Company } from '../types/portal';

// Default center coordinates for Iracema — Ceará
const IRACEMA_CENTER = { lat: -5.8118, lng: -38.3072 };

interface CompanyLocationMapProps {
  company: Company;
  className?: string;
  showFullAddressDetails?: boolean;
}

export const CompanyLocationMap: React.FC<CompanyLocationMapProps> = ({
  company,
  className = '',
  showFullAddressDetails = true,
}) => {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const [copied, setCopied] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const destinationCoords = useMemo(() => {
    if (
      typeof company.latitude === 'number' &&
      !isNaN(company.latitude) &&
      typeof company.longitude === 'number' &&
      !isNaN(company.longitude)
    ) {
      return { lat: company.latitude, lng: company.longitude };
    }
    return IRACEMA_CENTER;
  }, [company.latitude, company.longitude]);

  // Full address display string
  const fullAddressText = useMemo(() => {
    const parts: string[] = [];
    if (company.address) parts.push(company.address);
    if (company.neighborhood) parts.push(`Bairro ${company.neighborhood}`);
    if (company.reference) parts.push(`(${company.reference})`);
    if (company.city) parts.push(company.city);
    if (company.zipCode) parts.push(`CEP ${company.zipCode}`);
    return parts.join(' · ') || 'Iracema — Ceará';
  }, [company]);

  // Direct turn-by-turn route link on Google Maps
  const googleMapsRouteUrl = useMemo(() => {
    if (company.googleMapsUrl && company.googleMapsUrl.startsWith('http')) {
      return company.googleMapsUrl;
    }
    const dest =
      company.latitude && company.longitude
        ? `${company.latitude},${company.longitude}`
        : encodeURIComponent(
            `${company.name}, ${company.address || ''}, ${company.city || 'Iracema — CE'}`
          );

    if (userCoords) {
      return `https://www.google.com/maps/dir/?api=1&origin=${userCoords.lat},${userCoords.lng}&destination=${dest}&travelmode=driving`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=driving`;
  }, [company, userCoords]);

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocalização não suportada no seu navegador.');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setGeoError('Não foi possível obter sua localização atual no momento.');
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  const handleCopyAddress = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(`${company.name} - ${fullAddressText}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Map Stage */}
      <div className="relative w-full h-64 sm:h-72 rounded-xl overflow-hidden border border-stone-200 bg-stone-100 shadow-inner">
        {apiKey ? (
          <APIProvider apiKey={apiKey}>
            <GoogleMapComponent
              defaultCenter={destinationCoords}
              defaultZoom={16}
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              gestureHandling="cooperative"
              className="w-full h-full"
              disableDefaultUI={false}
            >
              <AdvancedMarker position={destinationCoords} title={company.name}>
                <Pin
                  background="#006a4f"
                  borderColor="#07110b"
                  glyphColor="#ffffff"
                  scale={1.2}
                />
              </AdvancedMarker>

              {userCoords && (
                <AdvancedMarker position={userCoords} title="Você está aqui">
                  <Pin
                    background="#ff5200"
                    borderColor="#ffffff"
                    glyphColor="#ffffff"
                    scale={1.1}
                  />
                </AdvancedMarker>
              )}
            </GoogleMapComponent>
          </APIProvider>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-stone-50 text-stone-700 space-y-3">
            <MapPin className="w-10 h-10 text-[#006a4f]" />
            <div>
              <p className="font-editorial text-base font-bold text-[#111111]">
                {company.name}
              </p>
              <p className="text-xs text-stone-600 mt-1 max-w-sm">{fullAddressText}</p>
            </div>
            <a
              href={googleMapsRouteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
            >
              <Navigation className="w-3.5 h-3.5" />
              Abrir Rota no Google Maps
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* Live Pin Badge Overlay */}
        <div className="absolute top-3 left-3 bg-white/95 backdrop-blur-sm border border-stone-200 px-3 py-1.5 rounded-lg shadow-md flex items-center gap-2 pointer-events-none">
          <span className="w-2.5 h-2.5 rounded-full bg-[#006a4f] animate-pulse" />
          <span className="text-[11px] font-bold text-[#111111] truncate max-w-[200px]">
            {company.name}
          </span>
        </div>
      </div>

      {/* Complete Address & Route Actions */}
      {showFullAddressDetails && (
        <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-widest text-[#006a4f]">
                Localização & Endereço Completo
              </span>
              <p className="text-xs sm:text-sm font-semibold text-[#111111] leading-snug">
                {company.address ? company.address : 'Endereço na sede de Iracema'}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 font-medium pt-0.5">
                {company.neighborhood && (
                  <span>Bairro: {company.neighborhood}</span>
                )}
                {company.city && (
                  <span>· {company.city}</span>
                )}
                {company.zipCode && (
                  <span>· CEP: {company.zipCode}</span>
                )}
              </div>
              {company.reference && (
                <p className="text-xs text-stone-700 italic flex items-center gap-1 pt-1">
                  <Compass className="w-3.5 h-3.5 text-[#ff5200] shrink-0" />
                  <span>Ponto de referência: {company.reference}</span>
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={handleCopyAddress}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-stone-200 text-stone-700 hover:text-[#006a4f] hover:border-[#006a4f] text-xs font-semibold rounded-lg shrink-0 transition-colors"
            >
              {copied ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#006a4f]" />
                  <span>Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar Endereço</span>
                </>
              )}
            </button>
          </div>

          {/* Action Buttons: Turn-by-Turn GPS navigation + User location route */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-stone-200">
            <a
              href={googleMapsRouteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff5200] hover:bg-[#e04800] text-white text-xs font-bold uppercase tracking-wider rounded-lg shadow-sm transition-colors"
            >
              <Navigation className="w-4 h-4 fill-white" />
              <span>Traçar Rota no Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>

            {!userCoords ? (
              <button
                type="button"
                onClick={handleGetLocation}
                disabled={locating}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-stone-300 hover:border-[#006a4f] text-[#006a4f] text-xs font-semibold rounded-lg transition-colors"
              >
                <Compass className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
                <span>{locating ? 'Obtendo GPS...' : 'Calcular rota do meu local'}</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#006a4f] font-semibold bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Origem definida a partir do seu GPS!
              </span>
            )}
          </div>

          {geoError && (
            <p className="text-[11px] text-amber-800 bg-amber-50 p-2 rounded-lg border border-amber-200">
              {geoError}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
