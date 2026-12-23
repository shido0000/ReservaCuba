import { useState } from 'react';
import { ArrowLeft, CheckCircle2, RotateCcw } from 'lucide-react';
import { navigateTo } from '../lib/router';
import { resetDemoDatabase } from '../lib/store';

export function ReadmePage() {
  const [resetDone, setResetDone] = useState(false);

  const handleReset = () => {
    resetDemoDatabase();
    setResetDone(true);
    window.setTimeout(() => setResetDone(false), 4000);
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#F1F5F9]">
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#0B0F17]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
          <button
            type="button"
            onClick={() => navigateTo('/', { tenantSlug: null, preserveTenant: false })}
            className="font-display text-lg font-bold text-white"
          >
            ReservaCuba
          </button>
          <button
            type="button"
            onClick={() => navigateTo('/', { tenantSlug: null, preserveTenant: false })}
            className="inline-flex items-center gap-1.5 text-sm text-[#94A3B8] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Inicio
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12 space-y-10">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Guía de despliegue, dominio wildcard y seguridad
          </h1>
          <p className="mt-2 text-sm text-[#94A3B8] leading-relaxed">
            Documentación técnica de ReservaCuba para pasar de esta demostración local a producción en Cloud Run con Cloud Firestore, subdominios dinámicos y pasarelas cubanas.
          </p>
        </div>

        {/* Reset Demo Utility */}
        <section className="rounded-xl border border-white/[0.08] bg-[#111827] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-sm font-semibold text-white">
              Datos de demostración
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Restaura los dos negocios iniciales (barberia-malecon y paladar-vedado) con sus reservas de ejemplo.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {resetDone && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Restaurado
              </span>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar demo
            </button>
          </div>
        </section>

        {/* Demo Credentials */}
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-white">
            1. Cuentas de prueba (contraseña: <code className="font-mono text-base text-[#60A5FA]">demo1234</code>)
          </h2>
          <div className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#111827]">
            <table className="w-full text-xs">
              <thead className="border-b border-white/[0.08] text-[#64748B]">
                <tr>
                  <th className="py-2.5 px-4 text-left font-medium">Negocio (slug)</th>
                  <th className="py-2.5 px-4 text-left font-medium">Rol</th>
                  <th className="py-2.5 px-4 text-left font-medium">Correo</th>
                  <th className="py-2.5 px-4 text-left font-medium">Alcance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] font-mono text-[#CBD5E1]">
                <tr>
                  <td className="py-2.5 px-4">barberia-malecon</td>
                  <td className="py-2.5 px-4">owner</td>
                  <td className="py-2.5 px-4">admin@barberiamalecon.cu</td>
                  <td className="py-2.5 px-4 font-sans">Acceso total</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4">barberia-malecon</td>
                  <td className="py-2.5 px-4">manager</td>
                  <td className="py-2.5 px-4">gerente@barberiamalecon.cu</td>
                  <td className="py-2.5 px-4 font-sans">Sucursal Vedado</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4">barberia-malecon</td>
                  <td className="py-2.5 px-4">staff</td>
                  <td className="py-2.5 px-4">recepcion@barberiamalecon.cu</td>
                  <td className="py-2.5 px-4 font-sans">Solo reservas Miramar</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4">paladar-vedado</td>
                  <td className="py-2.5 px-4">owner</td>
                  <td className="py-2.5 px-4">admin@paladarvedado.cu</td>
                  <td className="py-2.5 px-4 font-sans">Acceso total (USD)</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Wildcard Domain */}
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-white">
            2. Configuración de subdominio wildcard (<code className="font-mono text-base text-[#60A5FA]">*.reservacuba.app</code>)
          </h2>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Para enrutar cualquier negocio bajo su propio subdominio en producción, apunta el registro wildcard DNS hacia un balanceador HTTPS de Google Cloud con certificado administrado (o Cloudflare Proxy) conectado a Cloud Run.
          </p>
          <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0D121C] p-4 font-mono text-xs text-[#E2E8F0] leading-relaxed">
{`# Registros DNS recomendados
A     @                    <IP_BALANCEADOR_HTTPS>
A     *                    <IP_BALANCEADOR_HTTPS>
# o con Cloudflare / Proxy inverso
CNAME reservacuba.app      ghs.googlehosted.com
CNAME *                    reservacuba.app`}
          </pre>
        </section>

        {/* Cloud Run Deploy */}
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-white">
            3. Despliegue en Cloud Run
          </h2>
          <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0D121C] p-4 font-mono text-xs text-[#E2E8F0] leading-relaxed">
{`npm run build
gcloud run deploy reservacuba \\
  --source . \\
  --region us-central1 \\
  --allow-unauthenticated \\
  --set-env-vars="NODE_ENV=production"`}
          </pre>
        </section>

        {/* Firestore & Rules */}
        <section className="space-y-3">
          <h2 className="font-display text-xl font-semibold text-white">
            4. Conexión futura con Firebase y despliegue de reglas
          </h2>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            En la raíz del proyecto se incluyen <code className="font-mono text-white">firestore.rules</code> y <code className="font-mono text-white">firebase-blueprint.json</code> listos para desplegarse. Al habilitar Firebase en tu entorno, reemplaza el adaptador local de <code className="font-mono text-white">src/lib/store.ts</code> por llamadas <code className="font-mono text-white">runTransaction</code> contra Cloud Firestore y custom claims (<code className="font-mono text-white">tenantId</code>, <code className="font-mono text-white">role</code>, <code className="font-mono text-white">branchIds</code>).
          </p>
          <pre className="overflow-x-auto rounded-xl border border-white/[0.08] bg-[#0D121C] p-4 font-mono text-xs text-[#E2E8F0] leading-relaxed">
{`firebase deploy --only firestore:rules
# Las pasarelas Transfermóvil / Enzona deben llamar sus llaves secretas
# únicamente desde rutas server-side (/api/payments/*) o Firebase Functions.`}
          </pre>
        </section>
      </main>
    </div>
  );
}
