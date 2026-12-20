/*!
 * Revelio — Revelador de manuscritos
 * © 2026 Lucas Vinicius de Oliveira. Todos os direitos reservados.
 * Uso sujeito aos termos do arquivo LICENSE.
 */
/**
 * Raiz de composição: cria as dependências e as injeta nos componentes.
 * É o único lugar que conhece as implementações concretas.
 */
import { Store } from './core/Store.js';
import { createInitialState } from './state.js';
import { SETTINGS } from './config/settings.js';
import { createDefaultRegistry } from './domain/filters/index.js';
import { ProcessingClient } from './services/ProcessingClient.js';
import { createFileSaver } from './infrastructure/save/createFileSaver.js';
import { PdfExporter } from './infrastructure/pdf/PdfExporter.js';
import { TranscriptionRepository } from './infrastructure/storage/TranscriptionRepository.js';
import { initDesktopPlatform } from './infrastructure/platform/desktop.js';
import { InstallPrompt, registerServiceWorker } from './infrastructure/platform/pwa.js';
import { AppController } from './controllers/AppController.js';
import { Viewer } from './ui/components/Viewer.js';
import { CropOverlay } from './ui/components/CropOverlay.js';
import { ReadingRuler } from './ui/components/ReadingRuler.js';
import { Loupe } from './ui/components/Loupe.js';
import { RefineLayer } from './ui/components/RefineLayer.js';
import { BrushLayer } from './ui/components/BrushLayer.js';
import { VariantInspector } from './ui/components/VariantInspector.js';
import { InspectionToolbar } from './ui/panels/InspectionToolbar.js';
import { GuidedTour } from './ui/components/GuidedTour.js';
import { TourMemory } from './infrastructure/storage/TourMemory.js';
import { TOUR_STEPS } from './config/tour.js';
import { Tabs } from './ui/panels/Tabs.js';
import { FilterPanel } from './ui/panels/FilterPanel.js';
import { CropPanel } from './ui/panels/CropPanel.js';
import { VersoPanel } from './ui/panels/VersoPanel.js';
import { ReadingPanel } from './ui/panels/ReadingPanel.js';
import { TranscriptionPanel } from './ui/panels/TranscriptionPanel.js';
import { StatusBar } from './ui/panels/StatusBar.js';
import { FileControls } from './ui/panels/FileControls.js';
import { InstallButton } from './ui/panels/InstallButton.js';
import { DonationDialog } from './ui/panels/DonationDialog.js';
import { createSampleDocument } from './sample/SampleDocument.js';

const installPrompt = new InstallPrompt();

async function bootstrap() {
  const platform = initDesktopPlatform();
  registerServiceWorker(platform);
  const registry = createDefaultRegistry();
  const store = new Store(createInitialState(registry.defaultParams()));
  const controller = new AppController({
    store,
    registry,
    processing: await ProcessingClient.create(),
    fileSaver: await createFileSaver(),
    pdfExporter: new PdfExporter(new URL('../vendor/jspdf.umd.min.js', import.meta.url).href),
  });

  const viewer = new Viewer(store, controller);
  new CropOverlay(store, controller);
  new ReadingRuler(store, controller, viewer);
  new Loupe(store);
  new RefineLayer(store, controller);
  const brushLayer = new BrushLayer(store, controller);
  new VariantInspector(store, controller);
  new InspectionToolbar(store, controller, brushLayer);
  new GuidedTour(store, controller, TOUR_STEPS, new TourMemory()).startIfFirstVisit();
  new Tabs(store, controller);
  new FilterPanel(store, controller, registry);
  new VersoPanel(store, controller);
  new CropPanel(store, controller);
  new ReadingPanel(store, controller);
  new TranscriptionPanel(store, controller, TranscriptionRepository.fromBrowser(SETTINGS.storagePrefix));
  new StatusBar(store, controller);
  new FileControls(controller);
  new InstallButton(installPrompt, controller);
  new DonationDialog(SETTINGS.donation, controller);

  controller.setTip('Exemplo gerado pelo app, com texto fictício e página torta. Abra a sua foto acima.');
  await controller.loadImage(await createSampleDocument(), 'exemplo', true);
}

bootstrap().catch((e) => {
  const el = document.getElementById('status');
  if (el) el.textContent = `Falha ao iniciar: ${e.message}`;
  console.error(e);
});
