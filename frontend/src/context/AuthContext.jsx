import { createContext, useState, useEffect, useContext } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [currentProject, setCurrentProject] = useState(null);

  // Synchronize token changes
  useEffect(() => {
    if (token) {
      localStorage.setItem('token', token);
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      fetchUserProfile();
    } else {
      localStorage.removeItem('token');
      delete api.defaults.headers.common['Authorization'];
      setUser(null);
      setProjects([]);
      setCurrentProject(null);
      setLoading(false);
    }
  }, [token]);

  const fetchUserProfile = async () => {
    try {
      setLoading(true);
      const res = await api.get('/auth/me');
      setUser(res.data.data.user);
      
      // Load projects for this organization
      const projRes = await api.get('/projects');
      const loadedProjects = projRes.data.data.projects;
      setProjects(loadedProjects);

      // Load active project preference if exists
      const savedProjId = localStorage.getItem('preferred_project_id');
      const matched = loadedProjects.find(p => p.id === savedProjId);
      
      if (matched) {
        setCurrentProject(matched);
      } else if (loadedProjects.length > 0) {
        setCurrentProject(loadedProjects[0]);
        localStorage.setItem('preferred_project_id', loadedProjects[0].id);
      } else {
        setCurrentProject(null);
      }
    } catch (err) {
      console.error('Failed to load profile:', err.message);
      // Log out user if token is expired/invalid
      setToken(null);
    } finally {
      setLoading(false);
    }
  };

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: receivedToken, user: receivedUser } = res.data.data;
    setToken(receivedToken);
    setUser(receivedUser);
    return res.data;
  };

  const register = async (email, password, firstName, lastName, organizationName, organizationSlug) => {
    const res = await api.post('/auth/register', {
      email,
      password,
      firstName,
      lastName,
      organizationName,
      organizationSlug,
    });
    const { token: receivedToken, user: receivedUser } = res.data.data;
    setToken(receivedToken);
    setUser(receivedUser);
    return res.data;
  };

  const logout = () => {
    setToken(null);
    localStorage.removeItem('preferred_project_id');
  };

  const refreshProjects = async () => {
    try {
      const projRes = await api.get('/projects');
      const loadedProjects = projRes.data.data.projects;
      setProjects(loadedProjects);

      // Verify active project still exists
      if (currentProject) {
        const stillExists = loadedProjects.find(p => p.id === currentProject.id);
        if (!stillExists) {
          if (loadedProjects.length > 0) {
            changeActiveProject(loadedProjects[0]);
          } else {
            setCurrentProject(null);
            localStorage.removeItem('preferred_project_id');
          }
        }
      } else if (loadedProjects.length > 0) {
        changeActiveProject(loadedProjects[0]);
      }
    } catch (e) {
      console.error('Refresh projects error:', e.message);
    }
  };

  const changeActiveProject = (project) => {
    setCurrentProject(project);
    if (project) {
      localStorage.setItem('preferred_project_id', project.id);
    } else {
      localStorage.removeItem('preferred_project_id');
    }
  };

  const value = {
    user,
    token,
    loading,
    projects,
    currentProject,
    login,
    register,
    logout,
    refreshProjects,
    changeActiveProject,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return context;
}
