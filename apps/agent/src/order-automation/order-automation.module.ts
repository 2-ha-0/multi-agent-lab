import { Module, OnModuleInit } from '@nestjs/common';
import { BrowserService } from './common/browser.service.js';
import { BrowserSessionService } from './common/browser-session.service.js';
import { DownloadService } from './common/download.service.js';
import { FileValidator } from './common/file-validator.js';
import { LoggerService } from './common/logger.service.js';
import { ScreenshotService } from './common/screenshot.service.js';
import { MockSiteServer } from './mock/mock-site.server.js';
import { OrderDownloadService } from './order-download.service.js';
import { SiteWorkflowRegistry } from './site-workflow.registry.js';
import { LcnWorkflow } from './workflows/lcn.workflow.js';
import { SiteAWorkflow } from './workflows/site-a.workflow.js';
import { SiteBWorkflow } from './workflows/site-b.workflow.js';

@Module({
  providers: [
    BrowserService,
    BrowserSessionService,
    DownloadService,
    FileValidator,
    ScreenshotService,
    LoggerService,
    MockSiteServer,
    SiteWorkflowRegistry,
    SiteAWorkflow,
    SiteBWorkflow,
    LcnWorkflow,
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
  ) {}

  onModuleInit(): void {
    this.registry.register(this.siteAWorkflow);
    this.registry.register(this.siteBWorkflow);
    this.registry.register(this.lcnWorkflow);
  }
}
