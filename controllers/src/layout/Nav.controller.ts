import AppController from '../utils/AppController';

/** Navigation of the app: the link of the current page, the menu of a phone opened with its flag, and the navbar of a desktop open or collapsed */
export default class NavController extends AppController {
  /** Path of its state: its flag is on while the menu is open */
  protected root = '/nav';

  /** Whether a link leads to the current page */
  public isActive(sHref: string): boolean {
    return this.pathname === sHref;
  }

  /** Text of the current page, `nano.page` and its path with dots (`nano.page.admin.users`), else of the closest page above it */
  public title(): string {
    // The keys from its first page down to itself
    const aPages = this.pathname.split('/').slice(1);
    const aKeys = aPages.map((_sPage, iPage) =>
      ['nano.page', ...aPages.slice(0, iPage + 1)].join('.'),
    );

    // The last one with a text
    return aKeys.reduce((sTitle, sKey) => this.text(sKey, sTitle), this.text(aKeys[0]));
  }

  /** Whether the navbar is a rail of icons on a desktop: the user collapsed it, at `<root>/isCollapsed` */
  public isCollapsed(): boolean {
    return this.get('/isCollapsed') ?? false;
  }

  /** Collapses the navbar of a desktop to its rail, or opens it again */
  public collapse(): void {
    this.set('/isCollapsed', !this.isCollapsed());
  }

  /** Whether the navbar shows only its icons: collapsed on a desktop and not opened as the menu of a phone */
  public isRail(): boolean {
    return this.isCollapsed() && !this.isToggled();
  }

  /** Closes the menu, once a link is followed */
  public close(): void {
    this.set('/isToggled', false);
  }
}
