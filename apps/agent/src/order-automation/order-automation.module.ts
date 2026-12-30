import { Module, OnModuleInit } from '@nestjs/common';
import { LlmClient } from '../llm/llm.client.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { BrowserService } from './common/browser.service.js';
import { BrowserSessionService } from './common/browser-session.service.js';
import { DownloadService } from './common/download.service.js';
import { FileValidator } from './common/file-validator.js';
import { LocatorService } from './common/locator.service.js';
import { LocatorSuggestService } from './common/locator-suggest.service.js';
import { LoggerService } from './common/logger.service.js';
import { ScreenshotService } from './common/screenshot.service.js';
import { MockSiteServer } from './mock/mock-site.server.js';
import { OrderDownloadService } from './order-download.service.js';
import { SiteWorkflowRegistry } from './site-workflow.registry.js';
import { KimsclubWorkflow } from './workflows/kimsclub.workflow.js';
import { LcnWorkflow } from './workflows/lcn.workflow.js';
import { SiteAWorkflow } from './workflows/site-a.workflow.js';
import { SiteBWorkflow } from './workflows/site-b.workflow.js';

@Module({
  imports: [PrismaModule],
  providers: [
    BrowserService,
    BrowserSessionService,
    DownloadService,
    FileValidator,
    LlmClient,
    LocatorService,
    LocatorSuggestService,
    ScreenshotService,
    LoggerService,
    MockSiteServer,
    SiteWorkflowRegistry,
    SiteAWorkflow,
    SiteBWorkflow,
    LcnWorkflow,
    KimsclubWorkflow,
    OrderDownloadService,
  ],
  exports: [OrderDownloadService, SiteWorkflowRegistry],
})
export class OrderAutomationModule implements OnModuleInit {
  constructor(
    private readonly registry: SiteWorkflowRegistry,
    private readonly siteAWorkflow: SiteAWorkflow,
    private readonly siteBWorkflow: SiteBWorkflow,
    private readonly lcnWorkflow: LcnWorkflow,
    private readonly kimsclubWorkflow: KimsclubWorkflow,
  ) {}

  onModuleInit(): void {
    this.registry.register(this.siteAWorkflow);
    this.registry.register(this.siteBWorkflow);
    this.registry.register(this.lcnWorkflow);
    this.registry.register(this.kimsclubWorkflow);
  }
}
