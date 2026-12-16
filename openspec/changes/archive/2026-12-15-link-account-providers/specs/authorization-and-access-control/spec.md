## ADDED Requirements

### Requirement: Provider setup is guided and role ownership is stable
Administration SHALL offer custom OIDC and branded provider presets in a dialog with specific instructions, locally bundled logos and a redirect URI. All sign-in methods SHALL preserve the administrator-assigned role and grants.

#### Scenario: Configure a provider
- **WHEN** a Super Administrator selects a product
- **THEN** the dialog displays that product's issuer example, setup steps and relevant defaults without contacting the issuer

#### Scenario: Cancel or reject configuration
- **WHEN** the user cancels the dialog or submits an invalid preset
- **THEN** no provider changes are saved

#### Scenario: Use a second identity
- **WHEN** a user signs in with an extra provider that supplies different groups
- **THEN** the existing profile role remains unchanged

#### Scenario: Access a provisioned profile with hidden email and no supplied names
- **WHEN** the authorized projection omits the only identifying field of one or more Employees
- **THEN** the application loads them by unique UUID without exposing hidden fields and the server still validates complete identities before committing

## MODIFIED Requirements

### Requirement: Super Administrators control admission and federated roles
Only Super Administrators SHALL configure registration and OIDC providers, review requests and change existing roles. Every new password or OIDC registration SHALL receive the Employee role at activation, including pending registrations from before the upgrade. Existing roles MUST be preserved on upgrade. Neither provider settings nor claims SHALL assign roles. Provider changes SHALL revoke affected sessions.

#### Scenario: Assign and retain a role
- **WHEN** a Super Administrator assigns a Manager or custom role to a provisioned user who then signs in again through any provider
- **THEN** that role is retained regardless of the user's group membership

#### Scenario: Reject invalid administration
- **WHEN** a caller lacks authority, submits a role mapping, or a decision conflicts with an existing account
- **THEN** the transaction fails without partial changes
