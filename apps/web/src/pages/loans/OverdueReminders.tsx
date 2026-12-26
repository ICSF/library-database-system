import { useState } from 'react';

export function OverdueReminders() {
  const [autoEmail, setAutoEmail] = useState(false);
  const [preOverdueDays, setPreOverdueDays] = useState('5');
  const [overdueIntervalDays, setOverdueIntervalDays] = useState('7');

  return (
    <>
      <h1>Overdue Reminders</h1>
      <p className="help">
        Here, you can change settings for overdue reminders, view sent
        reminders, and manage reminders that need to be sent. <br />
      </p>

      <h3> Settings </h3>

      <form>
        <table>
          <tbody>
            <tr>
              <td>
                <label htmlFor="autoemail">Autoemail</label>
              </td>
              <td>
                <input
                  id="autoemail"
                  type="checkbox"
                  checked={autoEmail}
                  onChange={(event) => setAutoEmail(event.target.checked)}
                />
              </td>
            </tr>
            <tr>
              <td>
                <label htmlFor="pre-overdue-days">
                  Days before sending a pre-overdue email
                </label>
              </td>
              <td>
                <input
                  id="pre-overdue-days"
                  type="number"
                  min={1}
                  style={{ width: '5em' }}
                  value={preOverdueDays}
                  onChange={(event) => setPreOverdueDays(event.target.value)}
                />
              </td>
            </tr>
            <tr>
              <td>
                <label htmlFor="overdue-interval-days">
                  Interval between overdue reminders
                </label>
              </td>
              <td>
                <input
                  id="overdue-interval-days"
                  type="number"
                  min={1}
                  style={{ width: '5em' }}
                  value={overdueIntervalDays}
                  onChange={(event) =>
                    setOverdueIntervalDays(event.target.value)
                  }
                />
              </td>
            </tr>
          </tbody>
        </table>
      </form>

      <h3> Overdue Reminders Sent </h3>

      <h3> Overdue Reminders To Send </h3>
    </>
  );
}
