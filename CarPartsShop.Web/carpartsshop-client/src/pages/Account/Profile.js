import { useEffect, useState } from "react";
import { Button, Form, Row, Col, Alert, Spinner, InputGroup } from "react-bootstrap";
import { BsCheckCircleFill, BsPerson, BsShieldLock, BsEye, BsEyeSlash } from "react-icons/bs";
import { useAuth } from "../../context/AuthContext";
import {
  getMe,
  updateProfile as apiUpdateProfile,
  changePassword,
} from "../../services/userService";

export default function Profile() {
  const { user, updateUser, token } = useAuth();
  const [loading, setLoading] = useState(true);

  // Profile form
  const [firstName, setFirstName] = useState(user?.firstName || "");
  const [lastName, setLastName] = useState(user?.lastName || "");
  const [email, setEmail] = useState(user?.email || "");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileErr, setProfileErr] = useState("");
  const [profileOk, setProfileOk] = useState("");

  // Password form
  const [curPwd, setCurPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [newPwd2, setNewPwd2] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [changingPwd, setChangingPwd] = useState(false);
  const [pwdErr, setPwdErr] = useState("");
  const [pwdOk, setPwdOk] = useState("");

  useEffect(() => {
    let ignore = false;
    if (!token) {
      setLoading(false);
      return;
    }

    (async () => {
      setLoading(true);
      setProfileErr("");
      try {
        const me = await getMe();
        if (!ignore) {
          setFirstName(me.firstName ?? "");
          setLastName(me.lastName ?? "");
          setEmail(me.email ?? user?.email ?? "");
        }
      } catch {
        if (!ignore) setProfileErr("Failed to load profile.");
      } finally {
        if (!ignore) setLoading(false);
      }
    })();

    return () => {
      ignore = true;
    };
  }, [token, user?.email]);

  async function onSaveProfile(e) {
    e.preventDefault();
    setProfileErr("");
    setProfileOk("");
    if (!firstName.trim() || !lastName.trim()) {
      setProfileErr("Please enter both your first and last name.");
      return;
    }

    setSavingProfile(true);
    try {
      await apiUpdateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      updateUser({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      setProfileOk("Profile updated successfully.");
    } catch (e) {
      const msg = e?.response?.data;
      setProfileErr(typeof msg === "string" ? msg : "Failed to update profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function onChangePassword(e) {
    e.preventDefault();
    setPwdErr("");
    setPwdOk("");

    if (!curPwd || !newPwd) {
      setPwdErr("Please enter your current and new password.");
      return;
    }
    if (newPwd !== newPwd2) {
      setPwdErr("New passwords do not match.");
      return;
    }

    setChangingPwd(true);
    try {
      await changePassword({ currentPassword: curPwd, newPassword: newPwd });
      setCurPwd("");
      setNewPwd("");
      setNewPwd2("");
      setPwdOk("Password changed successfully.");
    } catch (e) {
      const msg = e?.response?.data;
      setPwdErr(typeof msg === "string" ? msg : "Failed to change password.");
    } finally {
      setChangingPwd(false);
    }
  }

  if (loading) {
    return (
      <div className="vstack gap-3">
        <div className="skeleton skeleton-text lg" style={{ width: 180 }} />
        <div className="skeleton" style={{ height: 180, borderRadius: 12 }} />
        <div className="skeleton" style={{ height: 190, borderRadius: 12 }} />
      </div>
    );
  }

  return (
    <div className="vstack gap-4">
      {/* Personal details */}
      <div>
        <div className="d-flex align-items-center gap-3 mb-4">
          <span className="kpi-icon blue"><BsPerson size={19} /></span>
          <div>
            <div className="section-eyebrow">Account details</div>
            <h1 className="h3 fw-bold mb-0">Profile</h1>
          </div>
        </div>

        {profileErr && <Alert variant="danger" className="py-2">{profileErr}</Alert>}
        {profileOk && (
          <Alert variant="success" className="d-flex align-items-center gap-2 py-2">
            <BsCheckCircleFill /> {profileOk}
          </Alert>
        )}

        <Form onSubmit={onSaveProfile} noValidate>
          <Row className="g-3">
            <Col md={6}>
              <Form.Group controlId="pfFirst">
                <Form.Label>First name</Form.Label>
                <Form.Control
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group controlId="pfLast">
                <Form.Label>Last name</Form.Label>
                <Form.Control
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={12}>
              <Form.Group controlId="pfEmail">
                <Form.Label>Email address</Form.Label>
                <Form.Control type="email" value={email} readOnly />
                <Form.Text className="text-muted">
                  Your login email cannot be changed here.
                </Form.Text>
              </Form.Group>
            </Col>
          </Row>

          <div className="mt-3">
            <Button type="submit" className="btn-brand px-4" disabled={savingProfile}>
              {savingProfile ? (
                <>
                  <Spinner as="span" animation="border" size="sm" className="me-2" />
                  Saving…
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </div>
        </Form>
      </div>

      {/* Password section */}
      <div className="pt-4 border-top">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
          <div className="d-flex align-items-center gap-3">
            <span className="kpi-icon amber"><BsShieldLock size={19} /></span>
            <div>
              <h2 className="h5 fw-bold mb-0">Change Password</h2>
              <div className="text-muted small">Keep your account protected</div>
            </div>
          </div>
          <Button
            type="button"
            variant="link"
            size="sm"
            className="text-decoration-none d-inline-flex align-items-center gap-1"
            onClick={() => setShowPwd((v) => !v)}
          >
            {showPwd ? <><BsEyeSlash /> Hide</> : <><BsEye /> Show</>}
          </Button>
        </div>

        {pwdErr && <Alert variant="danger" className="py-2">{pwdErr}</Alert>}
        {pwdOk && (
          <Alert variant="success" className="d-flex align-items-center gap-2 py-2">
            <BsCheckCircleFill /> {pwdOk}
          </Alert>
        )}

        <Form onSubmit={onChangePassword} noValidate>
          <Row className="g-3">
            <Col md={12}>
              <Form.Group controlId="pwdCur">
                <Form.Label>Current password</Form.Label>
                <InputGroup>
                  <Form.Control
                    type={showPwd ? "text" : "password"}
                    autoComplete="current-password"
                    value={curPwd}
                    onChange={(e) => setCurPwd(e.target.value)}
                    required
                  />
                </InputGroup>
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group controlId="pwdNew1">
                <Form.Label>New password</Form.Label>
                <Form.Control
                  type={showPwd ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  required
                />
              </Form.Group>
            </Col>
            <Col md={6}>
              <Form.Group controlId="pwdNew2">
                <Form.Label>Confirm new password</Form.Label>
                <Form.Control
                  type={showPwd ? "text" : "password"}
                  autoComplete="new-password"
                  value={newPwd2}
                  onChange={(e) => setNewPwd2(e.target.value)}
                  required
                />
              </Form.Group>
            </Col>
          </Row>
          <div className="mt-3">
            <Button variant="outline-primary" type="submit" disabled={changingPwd} className="px-4">
              {changingPwd ? (
                <>
                  <Spinner as="span" animation="border" size="sm" className="me-2" />
                  Updating…
                </>
              ) : (
                "Update Password"
              )}
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
}
