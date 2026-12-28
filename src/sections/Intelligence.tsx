import { t } from "../i18n";
import { useRef } from 'react';
import { CHAPTERS } from '../data/content';
import { INTELLIGENCE_DEMOS } from '../data/intelligence';
import { SectionShell } from '../components/ui';
import SensorPreview from '../components/SensorPreview';
import { useAIDemo } from '../hooks/useAIDemo';
import { useCampaignMotion } from '../hooks/useCampaignMotion';
import { useExperience } from '../store';

const STAGES = { ready: t("Listo"), listening: t("Escuchando"), processing: t("Procesando"), responding: t("Respondiendo") };

export default function Intelligence() {
  const root = useRef<HTMLDivElement>(null);
  useCampaignMotion(root);
  const runAI = useAIDemo();
  const action = useExperience(state => state.aiAction);
  const stage = useExperience(state => state.aiStage);
  const demo = INTELLIGENCE_DEMOS.find(item => item.id === 'autonomous')!;
  const active = action === 'autonomous';
  const ready = active && stage === 'responding';

  return (
    <SectionShell id="intelligence" chapter="intelligence" height={CHAPTERS[5].height} flow>
      <div ref={root} className="campaign-section campaign-vision">
        <div className="campaign-heading" data-motion-enter>
          <div><h2 className="font-display">{t("LO QUE VE")}<br />{t("EL COCHE.")}</h2><p>Halomind · Neural Path</p></div>
          <p className="campaign-intro">{t("La responsabilidad sigue siendo de quien conduce. Halomind une cámaras, radar y LiDAR, y AERION te lo explica con palabras claras.")}</p>
        </div>
        <div className="campaign-layout">
          <div className="campaign-story" data-motion-enter data-motion-order="1">
            <figure className="campaign-figure">
              <img
                src={`${import.meta.env.BASE_URL}images/aerion-road-ai-1280.webp`}
                srcSet={`${import.meta.env.BASE_URL}images/aerion-road-ai-640.webp 640w, ${import.meta.env.BASE_URL}images/aerion-road-ai-1280.webp 1280w`}
                sizes="(min-width: 1600px) 880px, (min-width: 1000px) 58vw, 100vw"
                width={1280} height={720} decoding="async" loading="lazy"
                alt={t("Cabina de AERION ONE con el tráfico detectado en la pantalla central")}
              />
              <figcaption>{t("Carretera, cabina y entorno. Un encuadre completo de la experiencia.")}</figcaption>
            </figure>
            <SensorPreview active={ready} />
          </div>
          <div className="campaign-controls" data-motion-enter data-motion-order="2">
            <button onClick={() => runAI('autonomous')} className="campaign-sensor-button" aria-pressed={ready}>
              {active && stage === 'listening' ? t("Escuchando…") : active && stage === 'processing' ? t("Uniendo datos de los sensores…") : ready ? t("✓ Vista de sensores activa") : t("Preguntar a AERION qué ve")}
            </button>
            <div className="campaign-hmi" data-stage={active ? stage : 'ready'}>
              <div className="campaign-hmi-status"><span><i className="ai-status-dot" aria-hidden="true" />{t("INTELIGENCIA AERION")}</span><span>{STAGES[active ? stage : 'ready']}</span></div>
              <p className="campaign-prompt font-display">“{demo.prompt}”</p>
              <div className="campaign-response" data-ready={ready} aria-hidden={!ready}><div><p>{demo.response}</p></div></div>
              <dl className="campaign-telemetry">
                {demo.telemetry.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{ready ? item.value : '—'}</dd></div>)}
              </dl>
            </div>
            <div className="campaign-system-facts"><p>{t("Asistencia")}{" "}<strong>L2+</strong></p><p>{t("Conductor")}{" "}<strong>{t("Atento")}</strong></p><p>{t("Fusión")}{" "}<strong>30 Hz</strong></p></div>
            <p className="campaign-note">{t("Demostración conceptual con datos simulados. No es conducción autónoma real.")}</p>
          </div>
        </div>
      </div>
    </SectionShell>
  );
}
