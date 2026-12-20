import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';

function SidebarSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <table>
      <thead>
        <tr>
          <th>{title}</th>
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

type SidebarLinkProps = {
  to: string;
  children: ReactNode;
};

function SidebarLink({ to, children }: SidebarLinkProps) {
  return (
    <tr>
      <td>
        <Link to={to}>{children}</Link>
      </td>
    </tr>
  );
}

function SidebarSubLink({ to, children }: SidebarLinkProps) {
  return (
    <li>
      <Link to={to}>{children}</Link>
    </li>
  );
}

export function Sidebar() {
  const { profile } = useAuth();
  const isHead = profile?.isHead;

  return (
    <aside className="menubar">
      <div style={{ textAlign: 'center' }}>
        <Link to="/portal" id="logo">
          <img
            src={`/logo_${isHead ? 'head' : 'duty'}.gif`}
            alt="ICSF"
            style={{ border: 0, margin: '10px 0' }}
          />
        </Link>
      </div>
      {/* DUTY LIBRARIAN LINKS */}
      <SidebarSection title="Duty Librarian">
        <SidebarLink to="/portal/items/search">Issue Loans</SidebarLink>
        <SidebarLink to="/portal/loans/search">Return Loans</SidebarLink>
        <SidebarLink to="/portal/members/add">Add Members</SidebarLink>
        <SidebarLink to="/portal/members/search">View/Edit Members</SidebarLink>
        <SidebarLink to="/portal/items/search">Search for an Item</SidebarLink>
      </SidebarSection>
      <br />
      {/* HEAD LIBRARIAN LINKS */}
      {isHead && (
        <>
          <SidebarSection title="Head Librarian">
            <SidebarLink to="/portal/items/add">Add Item</SidebarLink>
            <SidebarLink to="/portal/items/search">Edit Item</SidebarLink>
            <SidebarLink to="/portal/authors/search">Edit Author</SidebarLink>
            <SidebarLink to="/portal/loans/overdue-reminders">
              Overdue Reminders
            </SidebarLink>
            <SidebarLink to="/portal/loans/recall">Book Recalls</SidebarLink>
            <SidebarLink to="/portal/admin/email-templates">
              Email Templates
            </SidebarLink>
            <SidebarLink to="/portal/admin/backups">Backups</SidebarLink>
            <SidebarLink to="/portal/admin/rollover">
              Annual Rollover
            </SidebarLink>
          </SidebarSection>
          <br />
        </>
      )}
      {/* REPORTS LINKS */}
      <SidebarSection title="Reports">
        <tr>
          <td>
            <span className="submenu">Items</span>
            <ul>
              <SidebarSubLink to="/portal/reports/items-newest">
                New this Month
              </SidebarSubLink>
              <SidebarSubLink to="/portal/reports/loans">
                on Loan
              </SidebarSubLink>
              <SidebarSubLink to="/portal/reports/items-overdue">
                Overdue
              </SidebarSubLink>
              {isHead && (
                <>
                  <SidebarSubLink to="/portal/reports/bookcrawl">
                    for Bookcrawl
                  </SidebarSubLink>
                  <SidebarSubLink to="/portal/reports/stockcheck">
                    for Stock Check
                  </SidebarSubLink>
                </>
              )}
              <SidebarSubLink to="/portal/reports/items-damaged">
                Damaged
              </SidebarSubLink>
              <SidebarSubLink to="/portal/reports/items-awol">
                AWOL Items
              </SidebarSubLink>
              <SidebarSubLink to="/portal/reports/items-not-borrowable">
                Not Borrowable
              </SidebarSubLink>
              <SidebarSubLink to="/portal/reports/items-wcomments">
                With Comments
              </SidebarSubLink>
              <SidebarSubLink to="/portal/reports/items-retired">
                Retired Items
              </SidebarSubLink>
            </ul>
          </td>
        </tr>
        {isHead && (
          <tr>
            <td>
              <span className="submenu">Authors</span>
              <ul>
                <SidebarSubLink to="/portal/reports/authors-noitems">
                  with No Items
                </SidebarSubLink>
              </ul>
            </td>
          </tr>
        )}
        <tr>
          <td>
            <span className="submenu">Members</span>
            <ul>
              <SidebarSubLink to="/portal/reports/members-by-number">
                by Number
              </SidebarSubLink>
              <SidebarSubLink to="/portal/reports/members-by-dept">
                by Dept
              </SidebarSubLink>
              <SidebarSubLink to="/portal/reports/disabled-members">
                Disabled
              </SidebarSubLink>
            </ul>
          </td>
        </tr>
        <tr>
          <td>
            <span className="submenu">Statistics</span>
            <ul>
              <SidebarSubLink to="/portal/reports/loanstats-summary">
                Grand Summary
              </SidebarSubLink>
              <li>
                <Link to="/portal/reports/loanstats-popular-items">
                  Popular Items
                </Link>{' '}
                (
                <Link to="/portal/reports/loanstats-allyears-popular-items">
                  ever!
                </Link>
                )
              </li>
              <li>
                <Link to="/portal/reports/loanstats-popular-authors">
                  Popular Authors
                </Link>{' '}
                (
                <Link to="/portal/reports/loanstats-allyears-popular-authors">
                  ever!
                </Link>
                )
              </li>
              <li>
                <Link to="/portal/reports/loanstats-popular-series">
                  Popular Series
                </Link>{' '}
                (
                <Link to="/portal/reports/loanstats-allyears-popular-series">
                  ever!
                </Link>
                )
              </li>
              <SidebarSubLink to="/portal/reports/loans?all=true">
                All Loans (list)
              </SidebarSubLink>
              <SidebarSubLink to="/portal/reports/loanstats-borrowers">
                Borrowers
              </SidebarSubLink>
            </ul>
          </td>
        </tr>
      </SidebarSection>
      <br />
      {/* DATABASE ADMIN */}
      {isHead && (
        <>
          <SidebarSection title="Database Admin">
            <SidebarLink to="/portal/admin/item-type-loc">
              Item Types/Locations
            </SidebarLink>
            <SidebarLink to="/portal/admin/departments">
              Departments
            </SidebarLink>
            <SidebarLink to="/portal/admin/members">
              Members/Membership
            </SidebarLink>
            <SidebarLink to="/portal/admin/supermembers">
              Cross-year members
            </SidebarLink>
            <SidebarLink to="/portal/reports/scratch-variables">
              Scratch Variables
            </SidebarLink>
          </SidebarSection>
          <br />
          <SidebarSection title="Database Dev">
            <SidebarLink to="/portal/admin/config">
              Installation/Config
            </SidebarLink>
            <tr>
              <td>
                <a href="/api-docs/">API classes/functions</a>
              </td>
            </tr>
            <tr>
              <td>
                <a href="https://sproutliner.com/lists/icsfdb">ToDo list</a>
              </td>
            </tr>
            <tr>
              <td>
                {/* TODO: point at wherever bug reports now live */}
                <a href="#">Bug reports</a>
              </td>
            </tr>
          </SidebarSection>
          <br />
        </>
      )}
      {/* OTHER RELEVANT ICSF LINKS */}
      <SidebarSection title="Other ICSF links">
        <tr>
          <td>
            <a href="https://icsf.github.io/icsf/">ICSF Website</a>
          </td>
        </tr>
        {/* TODO: fix link and add more?*/}
        <tr>
          <td>
            <a href="https://www.icsf.co.uk/frameset.php?warp=requestlist">
              ICSF Request List
            </a>
          </td>
        </tr>
      </SidebarSection>
      <br />
    </aside>
  );
}
