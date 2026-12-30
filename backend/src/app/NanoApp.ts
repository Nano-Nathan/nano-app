import express, { type Express } from 'express';
import 'dotenv/config';
import { Logger } from '@nano-app/core';
import Plugin from '../plugins/Plugin';
import PluginManager from '../plugins/PluginManager';
import Auth from '../auth/Auth';
import { PACKAGES, PORT, SETTINGS } from '../const';
import { errorHandler, notFoundHandler } from './handlers/errors';
import packages from './packages';
import type { NanoAppConfig } from '../types/app';

/** Main NanoApp class */
export default class NanoApp {
  protected oApp: Express;
  protected oConfig: NanoAppConfig;

  constructor(oConfig: NanoAppConfig = {}) {
    this.oApp = express();
    this.oConfig = oConfig;
    this.start();
  }

  /** Starts the application */
  private async start(): Promise<void> {
    try {
      await this.initialize();

      // Init server
      const iPort = this.oConfig.port ?? PORT;
      this.oApp.listen(iPort, () => {
        // Runs the consumer listener
        this.oConfig.listener?.();

        // Startup log
        Logger.info(`Nano App running on port ${iPort}`);
      });
    } catch (oError) {
      Logger.error('Error trying to start the server.', oError);
      process.exit(1);
    }
  }

  /** Initializes the application in the right order */
  private async initialize(): Promise<void> {
    // Express settings, over the defaults
    for (const [sKey, oValue] of Object.entries({ ...SETTINGS, ...this.oConfig.settings })) {
      this.oApp.set(sKey, oValue);
    }

    // Packages (body parsers included: they go first)
    for (const fnPackage of packages({ ...PACKAGES, ...this.oConfig.packages })) {
      this.oApp.use(fnPackage);
    }

    // Better Auth's endpoints, when it is on, after nano-app's routes over it
    const aAuth = await Auth.init(this.oConfig.auth);
    const aAuthRoutes = await new Plugin(Auth.plugin()).build();

    // Then the plugins: before, the app's and after
    const aPlugins = await PluginManager.build(this.oConfig);

    // The mail of the initial admin, which the startup does not wait for
    void Auth.invite();

    // Registers them in order: a route on its path, a middleware on every request
    for (const { path, handler } of [...aAuthRoutes, ...aAuth, ...aPlugins]) {
      if (path) {
        Logger.info(path);
        this.oApp.all(path, handler);
      } else {
        this.oApp.use(handler);
      }
    }

    // Unmatched requests become a 404 for the error handler
    this.oApp.use(notFoundHandler);

    // Error handler: always last, so it covers every package above
    this.oApp.use(errorHandler);
  }
}
