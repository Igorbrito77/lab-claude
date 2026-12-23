import { Module } from '@nestjs/common';
import { SaudeResolver } from './saude.resolver.js';
import { SaudeService } from './saude.service.js';

@Module({ providers: [SaudeResolver, SaudeService] })
export class SaudeModule {}
